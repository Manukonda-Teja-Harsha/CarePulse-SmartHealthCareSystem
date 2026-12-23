package com.carepulse;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
class CarePulseIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper mapper;

    private String loginAndGetToken(String identifier, String password) throws Exception {
        String body = mapper.writeValueAsString(new LoginPayload(identifier, password));
        MvcResult res = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();
        return mapper.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    private record LoginPayload(String identifier, String password) {}

    @Test
    void jwtLoginWorksForAllRolesAndRejectsBadPassword() throws Exception {
        String adminToken = loginAndGetToken("ADMIN01", "admin123");
        loginAndGetToken("REC001", "rec123");
        loginAndGetToken("DOC001", "doctor123");
        loginAndGetToken("UHID000001", "9876543210");

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.loginId").value("ADMIN01"))
                .andExpect(jsonPath("$.role").value("admin"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"identifier\":\"ADMIN01\",\"password\":\"wrongpass\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void doubleBookingReturns409AndCancelReleasesSlot() throws Exception {
        String patToken = loginAndGetToken("UHID000001", "9876543210");

        MvcResult docRes = mockMvc.perform(get("/api/v1/doctors"))
                .andExpect(status().isOk())
                .andReturn();
        long doctorId = mapper.readTree(docRes.getResponse().getContentAsString()).get(0).get("id").asLong();

        // Pick a date far outside the seeded 14-day window so slot is guaranteed free
        String futureDate = LocalDate.now().plusDays(40).toString();
        String payload = """
                {
                  "doctorId": %d,
                  "appointmentDate": "%s",
                  "startTime": "10:30 AM",
                  "mode": "IN_PERSON",
                  "reason": "JUnit double-booking lock verification"
                }
                """.formatted(doctorId, futureDate);

        // 1st booking succeeds
        MvcResult createdRes = mockMvc.perform(post("/api/v1/appointments")
                        .header("Authorization", "Bearer " + patToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andReturn();
        long aptId = mapper.readTree(createdRes.getResponse().getContentAsString()).get("id").asLong();

        // 2nd booking on exact same doctor + date + time MUST fail with 409 Conflict
        mockMvc.perform(post("/api/v1/appointments")
                        .header("Authorization", "Bearer " + patToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict());

        // Cancel the 1st booking -> releases active_slot_flag
        mockMvc.perform(patch("/api/v1/appointments/" + aptId)
                        .header("Authorization", "Bearer " + patToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CANCELLED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        // Re-booking the released slot succeeds
        mockMvc.perform(post("/api/v1/appointments")
                        .header("Authorization", "Bearer " + patToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated());
    }

    @Test
    void transactionalPharmacyDispenseUpdatesRxAndGenerates7030Invoice() throws Exception {
        String adminToken = loginAndGetToken("ADMIN01", "admin123");

        MvcResult ordersRes = mockMvc.perform(get("/api/v1/pharmacy/orders")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode orders = mapper.readTree(ordersRes.getResponse().getContentAsString());
        Long pendingOrderId = null;
        for (JsonNode o : orders) {
            if ("PENDING".equalsIgnoreCase(o.get("status").asText())) {
                pendingOrderId = o.get("id").asLong();
                break;
            }
        }
        assertNotNull(pendingOrderId, "Expected at least one PENDING pharmacy order in seed data");

        // Dispense 10 units @ ₹20.00 = ₹200.00 total -> ₹140.00 insurance (70%) + ₹60.00 patient payable (30%)
        MvcResult dispenseRes = mockMvc.perform(post("/api/v1/pharmacy/orders/" + pendingOrderId + "/dispense")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quantity\":10,\"unitPriceInr\":20.00,\"batchNumber\":\"TEST-B99\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.order.status").value("DISPENSED"))
                .andExpect(jsonPath("$.order.batchNumber").value("TEST-B99"))
                .andExpect(jsonPath("$.prescription.dispenseStatus").value("DISPENSED"))
                .andReturn();

        JsonNode body = mapper.readTree(dispenseRes.getResponse().getContentAsString());
        JsonNode invoice = body.get("invoice");
        assertEquals(200.0, invoice.get("totalInr").asDouble(), 0.01);
        assertEquals(140.0, invoice.get("insuranceCoveredInr").asDouble(), 0.01);
        assertEquals(60.0, invoice.get("patientPayableInr").asDouble(), 0.01);

        // Dispensing the same order twice must fail with 409 Conflict
        mockMvc.perform(post("/api/v1/pharmacy/orders/" + pendingOrderId + "/dispense")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isConflict());
    }

    @Test
    void publicQrVerificationReturnsMaskedSummaryAnd404OnUnknown() throws Exception {
        mockMvc.perform(get("/api/v1/verify/RX-CP202601"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true))
                .andExpect(jsonPath("$.type").value("PRESCRIPTION"))
                .andExpect(jsonPath("$.patientMasked").value(containsString("***")));

        mockMvc.perform(get("/api/v1/verify/RX-DOES-NOT-EXIST"))
                .andExpect(status().isNotFound());
    }

    @Test
    void roleAuthorizationBlocksPatientFromAdminEndpoints() throws Exception {
        String patToken = loginAndGetToken("UHID000001", "9876543210");

        mockMvc.perform(get("/api/v1/accounts")
                        .header("Authorization", "Bearer " + patToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/pharmacy/orders/1/dispense")
                        .header("Authorization", "Bearer " + patToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void doctorClinicStatusUpdatesLiveAndBlocksPatient() throws Exception {
        String docToken = loginAndGetToken("DOC001", "doctor123");
        String patToken = loginAndGetToken("UHID000001", "9876543210");

        mockMvc.perform(patch("/api/v1/doctors/status")
                        .header("Authorization", "Bearer " + docToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clinicStatus\":\"DELAYED_15\",\"delayMinutes\":15}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.clinicStatus").value("DELAYED_15"))
                .andExpect(jsonPath("$.delayMinutes").value(15));

        mockMvc.perform(get("/api/v1/doctors"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].clinicStatus").value("DELAYED_15"))
                .andExpect(jsonPath("$[0].delayMinutes").value(15));

        mockMvc.perform(patch("/api/v1/doctors/status")
                        .header("Authorization", "Bearer " + patToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clinicStatus\":\"ON_TIME\"}"))
                .andExpect(status().isForbidden());
    }
}
