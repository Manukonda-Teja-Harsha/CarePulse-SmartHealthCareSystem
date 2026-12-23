package com.carepulse.ai;

import com.carepulse.auth.User;
import com.carepulse.clinic.*;
import com.carepulse.config.ReferenceCache;
import com.carepulse.pharmacy.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * Role-Scoped, Data-Grounded CarePulse AI Service (Google Gemini 3 Flash Preview).
 *  - PATIENT: Strictly their OWN appointments, Rx, labs, invoices, token & doctor delays.
 *  - DOCTOR: Their own schedule, OPD queue, assigned clinical records/Rx + clinical classification.
 *  - RECEPTIONIST: Doctors' live clinic status/delays, rooms, today's queue & front-desk ops.
 *  - ADMIN: Full hospital analytics, department visit counts, doctor success rates, pharmacy & billing.
 *  - PUBLIC: Public doctor directory, fees, timings, and registration guidance.
 *
 * Uses an English-pivot system prompt to answer in all 6 languages (en, te, hi, kn, ml, ta).
 */
@Service
public class AiService {
    private static final Map<String, String> LANGUAGE_NAMES = Map.of(
            "en", "English",
            "te", "Telugu",
            "hi", "Hindi",
            "kn", "Kannada",
            "ml", "Malayalam",
            "ta", "Tamil"
    );

    private static final long CONTEXT_CACHE_TTL_MS = 30_000L;

    private record CachedContext(String text, long expiresAt) {}

    private final RestClient restClient;
    private final String apiKey;
    private final String primaryModel;
    private final ReferenceCache cache;
    private final AppointmentRepository appointments;
    private final QueueTokenRepository queueTokens;
    private final ClinicalItemRepository clinicalItems;
    private final PrescriptionRepository prescriptions;
    private final PharmacyOrderRepository pharmacyOrders;
    private final InvoiceRepository invoices;
    private final ConcurrentHashMap<String, CachedContext> contextCache = new ConcurrentHashMap<>();

    public AiService(
            @Value("${app.ai.gemini-api-key:}") String apiKey,
            @Value("${app.ai.gemini-model:gemini-3-flash-preview}") String model,
            ReferenceCache cache,
            AppointmentRepository appointments,
            QueueTokenRepository queueTokens,
            ClinicalItemRepository clinicalItems,
            PrescriptionRepository prescriptions,
            PharmacyOrderRepository pharmacyOrders,
            InvoiceRepository invoices
    ) {
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(Duration.ofSeconds(12));
        this.restClient = RestClient.builder()
                .baseUrl("https://generativelanguage.googleapis.com")
                .requestFactory(requestFactory)
                .build();
        this.apiKey = apiKey != null ? apiKey.trim() : "";
        this.primaryModel = model != null && !model.isBlank() ? model.trim() : "gemini-3.1-flash-lite-preview";
        this.cache = cache;
        this.appointments = appointments;
        this.queueTokens = queueTokens;
        this.clinicalItems = clinicalItems;
        this.prescriptions = prescriptions;
        this.pharmacyOrders = pharmacyOrders;
        this.invoices = invoices;
    }

    public String ask(String mode, String language, String message, Long userId, String role) {
        String langCode = language != null && LANGUAGE_NAMES.containsKey(language.toLowerCase())
                ? language.toLowerCase() : "en";
        String langName = LANGUAGE_NAMES.get(langCode);
        String safeRole = role != null ? role.toUpperCase() : "PUBLIC";

        String roleRules = switch (safeRole) {
            case "PATIENT" -> """
                    You are CarePulse Patient AI.
                    STRICT PRIVACY RULE: You may ONLY discuss this patient's own health details listed in CONTEXT below.
                    If they ask about another patient, any doctor's private stats, receptionist data, or hospital admin analytics, politely refuse and offer to help with their own appointments, prescriptions, labs, bills, or symptoms.
                    """;
            case "DOCTOR" -> """
                    You are CarePulse Clinical Copilot for a DOCTOR.
                    Help classify symptoms/triage, review their assigned patients' labs/notes/prescriptions from CONTEXT, draft concise SOAP notes, and summarize their today's schedule & OPD queue.
                    Do not disclose hospital-wide admin finances or unrelated doctors' private records.
                    """;
            case "RECEPTIONIST" -> """
                    You are CarePulse Front-Desk AI for a RECEPTIONIST.
                    Help with doctor live clinic status/delays, OPD queue tokens, room assignments, booking/walk-in guidance, and UHID registration steps using CONTEXT.
                    Do not reveal sensitive medical diagnoses or admin-only password/financial controls.
                    """;
            case "ADMIN" -> """
                    You are CarePulse Hospital Operations AI for the ADMIN.
                    Provide accurate executive summaries of hospital visits, department/cause breakdowns, doctor success rates & patient loads, pending pharmacy orders, and pending INR billing from CONTEXT.
                    """;
            default -> """
                    You are CarePulse Public Hospital Assistant.
                    Help visitors discover doctors, departments, INR consultation fees, online/offline timings, and explain that new patients register at Reception to get a UHID.
                    Do not disclose any private patient, staff, or admin data.
                    """;
        };

        String context = getCachedRoleContext(userId, safeRole);

        if (!apiKey.isBlank()) {
            boolean isSoap = "SOAP_NOTE".equalsIgnoreCase(mode);
            String systemPrompt = """
                    %s
                    Active Mode: %s.
                    Internal English-Pivot Workflow:
                    1. Understand the user's message in any of English, Telugu, Hindi, Kannada, Malayalam, or Tamil.
                    2. Ground every factual answer strictly in the LIVE CONTEXT below (never invent appointments, medicines, or numbers).
                    3. Reply STRICTLY in %s.
                    KEEP IT VERY SHORT: answer in 1-3 crisp sentences (under 40 words total unless SOAP_NOTE mode). No long essays, no extra fluff.
                    Remind users to consult a doctor only for urgent symptoms.

                    === LIVE AUTHORIZED CONTEXT (%s) ===
                    %s
                    """.formatted(roleRules, mode != null ? mode : "CHAT", langName, safeRole, context);

            List<String> modelsToTry = new ArrayList<>();
            modelsToTry.add(primaryModel);
            if (!"gemini-3-flash-preview".equals(primaryModel)) {
                modelsToTry.add("gemini-3-flash-preview");
            }

            for (String m : modelsToTry) {
                String answer = callGemini(m, systemPrompt, message, isSoap);
                if (answer != null && !answer.isBlank()) {
                    return answer;
                }
            }
        }

        // Data-grounded fallback so EVERY question always gets a real answer even if Gemini hits rate limit
        return buildGroundedFallback(safeRole, langName, message, context);
    }

    private String getCachedRoleContext(Long userId, String role) {
        String key = role + ":" + (userId != null ? userId : "anon");
        long now = System.currentTimeMillis();
        CachedContext cached = contextCache.get(key);
        if (cached != null && cached.expiresAt() > now) {
            return cached.text();
        }
        String fresh = buildRoleContext(userId, role);
        contextCache.put(key, new CachedContext(fresh, now + CONTEXT_CACHE_TTL_MS));
        return fresh;
    }

    @SuppressWarnings("unchecked")
    private String callGemini(String model, String systemPrompt, String message, boolean isSoap) {
        Map<String, Object> generationConfig = new HashMap<>();
        generationConfig.put("maxOutputTokens", isSoap ? 350 : 120);
        generationConfig.put("temperature", 0.3);
        // Disable hidden thinking tokens on Flash/Lite models for ~3-5x faster replies
        generationConfig.put("thinkingConfig", Map.of("thinkingBudget", 0));

        Map<String, Object> body = Map.of(
                "system_instruction", Map.of("parts", List.of(Map.of("text", systemPrompt))),
                "contents", List.of(Map.of("parts", List.of(Map.of("text", message)))),
                "generationConfig", generationConfig
        );
        try {
            Map<String, Object> response = restClient.post()
                    .uri("/v1beta/models/{model}:generateContent?key={key}", model, apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);

            if (response != null && response.get("candidates") instanceof List<?> candidates && !candidates.isEmpty()) {
                Map<String, Object> first = (Map<String, Object>) candidates.get(0);
                Map<String, Object> content = (Map<String, Object>) first.get("content");
                List<Map<String, Object>> parts = (List<Map<String, Object>>) content.get("parts");
                if (parts != null && !parts.isEmpty() && parts.get(0).get("text") != null) {
                    return parts.get(0).get("text").toString().trim();
                }
            }
        } catch (Exception ignored) {
            // Try next fallback model or grounded fallback
        }
        return null;
    }

    private String buildRoleContext(Long userId, String role) {
        Map<Long, User> userMap = cache.getUserMap();
        Map<Long, DoctorProfile> docProfiles = cache.getDoctorProfileMap();
        LocalDate today = LocalDate.now();
        StringBuilder sb = new StringBuilder();
        sb.append("Today: ").append(today).append("\n");

        if ("PATIENT".equals(role) && userId != null) {
            User me = userMap.get(userId);
            if (me != null) {
                sb.append("Patient: ").append(me.getName()).append(" (").append(me.getLoginId()).append(")\n");
            }
            List<Appointment> myApts = appointments.findByPatientIdOrderByAppointmentDateAscStartTimeAsc(userId);
            sb.append("My Appointments (").append(myApts.size()).append("):\n");
            myApts.stream().limit(8).forEach(a -> {
                User d = userMap.get(a.getDoctorId());
                DoctorProfile dp = docProfiles.get(a.getDoctorId());
                String delay = (dp != null && !"ON_TIME".equals(dp.getClinicStatus()))
                        ? " [LIVE STATUS: " + dp.getClinicStatus() + " +" + dp.getDelayMinutes() + "m]" : " [ON TIME]";
                sb.append("- ").append(a.getAppointmentDate()).append(" ").append(a.getStartTime())
                        .append(" | ").append(a.getMode()).append(" | ").append(a.getStatus())
                        .append(" | ").append(d != null ? d.getName() : "Doctor").append(delay).append("\n");
            });

            List<Prescription> myRx = prescriptions.findByPatientIdOrderByCreatedAtDesc(userId);
            sb.append("My Prescriptions (").append(myRx.size()).append("):\n");
            myRx.stream().limit(6).forEach(r ->
                    sb.append("- ").append(r.getMedicine()).append(" ").append(r.getDosage() != null ? r.getDosage() : "")
                            .append(" (").append(r.getDispenseStatus()).append(", code ").append(r.getVerificationCode()).append(")\n")
            );

            List<ClinicalItem> myClin = clinicalItems.findByPatientIdOrderByCreatedAtDesc(userId);
            sb.append("My Labs/Records (").append(myClin.size()).append("):\n");
            myClin.stream().limit(6).forEach(c ->
                    sb.append("- [").append(c.getItemType()).append("] ").append(c.getTitle())
                            .append(" (").append(c.getStatus()).append("): ").append(trim(c.getContent(), 90)).append("\n")
            );

            List<Invoice> myInv = invoices.findByPatientIdOrderByCreatedAtDesc(userId);
            sb.append("My Invoices (").append(myInv.size()).append("):\n");
            myInv.stream().limit(4).forEach(i ->
                    sb.append("- ").append(i.getVerificationCode()).append(": Total ₹").append(i.getTotalInr())
                            .append(", Patient Payable ₹").append(i.getPatientPayableInr())
                            .append(" (").append(i.getStatus()).append(")\n")
            );

            List<QueueToken> myTok = queueTokens.findByPatientIdOrderByIdDesc(userId);
            if (!myTok.isEmpty()) {
                QueueToken t = myTok.get(0);
                sb.append("My Live Queue Token: ").append(t.getTokenNo()).append(" (").append(t.getStatus()).append(")\n");
            }
            return sb.toString();
        }

        if ("DOCTOR".equals(role) && userId != null) {
            User me = userMap.get(userId);
            DoctorProfile dp = docProfiles.get(userId);
            if (me != null) {
                sb.append("Doctor: ").append(me.getName()).append(" (").append(me.getLoginId()).append(")");
                if (dp != null) {
                    sb.append(" | Dept: ").append(dp.getDepartment()).append(" | Room: ").append(dp.getRoom())
                            .append(" | Status: ").append(dp.getClinicStatus()).append(" (+").append(dp.getDelayMinutes()).append("m)");
                }
                sb.append("\n");
            }
            List<Appointment> myApts = appointments.findByDoctorIdOrderByAppointmentDateAscStartTimeAsc(userId);
            long todayCount = myApts.stream().filter(a -> today.equals(a.getAppointmentDate())).count();
            long comp = myApts.stream().filter(a -> "COMPLETED".equals(a.getStatus())).count();
            long upc = myApts.stream().filter(a -> "CONFIRMED".equals(a.getStatus())).count();
            sb.append("My Schedule Summary: Today=").append(todayCount).append(", Completed=").append(comp).append(", Upcoming=").append(upc).append("\n");
            myApts.stream().filter(a -> !a.getAppointmentDate().isBefore(today)).limit(8).forEach(a -> {
                User p = userMap.get(a.getPatientId());
                sb.append("- ").append(a.getAppointmentDate()).append(" ").append(a.getStartTime())
                        .append(" | ").append(a.getMode()).append(" | ").append(p != null ? p.getName() : "Patient")
                        .append(" | ").append(a.getReason()).append("\n");
            });
            List<QueueToken> myQ = queueTokens.findByDoctorIdOrderByIdAsc(userId);
            long waiting = myQ.stream().filter(q -> "WAITING".equals(q.getStatus())).count();
            sb.append("My OPD Waiting Queue: ").append(waiting).append(" waiting / ").append(myQ.size()).append(" total tokens.\n");
            return sb.toString();
        }

        if ("RECEPTIONIST".equals(role)) {
            sb.append("Doctors Live Clinic Status:\n");
            userMap.values().stream().filter(u -> "DOCTOR".equals(u.getRole())).forEach(d -> {
                DoctorProfile dp = docProfiles.get(d.getId());
                if (dp != null) {
                    sb.append("- ").append(d.getName()).append(" (").append(dp.getDepartment()).append(", ").append(dp.getRoom())
                            .append("): ").append(dp.getClinicStatus()).append(" +").append(dp.getDelayMinutes()).append("m\n");
                }
            });
            List<QueueToken> allQ = queueTokens.findAllByOrderByIdDesc();
            long waiting = allQ.stream().filter(q -> "WAITING".equals(q.getStatus())).count();
            long called = allQ.stream().filter(q -> "CALLED".equals(q.getStatus()) || "IN_CONSULT".equals(q.getStatus())).count();
            long todayApts = appointments.findByAppointmentDateBetweenOrderByAppointmentDateAscStartTimeAsc(today, today).size();
            sb.append("Today Appointments: ").append(todayApts).append(" | Queue: ").append(waiting).append(" waiting, ").append(called).append(" active.\n");
            sb.append("New patient registration creates UHID000001+ with initial password = 10-digit mobile number.\n");
            return sb.toString();
        }

        if ("ADMIN".equals(role)) {
            long pats = userMap.values().stream().filter(u -> "PATIENT".equals(u.getRole())).count();
            long docs = userMap.values().stream().filter(u -> "DOCTOR".equals(u.getRole())).count();
            long recs = userMap.values().stream().filter(u -> "RECEPTIONIST".equals(u.getRole())).count();
            List<Appointment> allApts = appointments.findAll();
            long comp = allApts.stream().filter(a -> "COMPLETED".equals(a.getStatus())).count();
            long upc = allApts.stream().filter(a -> "CONFIRMED".equals(a.getStatus())).count();
            long canc = allApts.stream().filter(a -> "CANCELLED".equals(a.getStatus())).count();

            sb.append("Hospital Users: ").append(pats).append(" patients, ").append(docs).append(" doctors, ").append(recs).append(" receptionists.\n");
            sb.append("Appointments: ").append(allApts.size()).append(" total (Completed=").append(comp)
                    .append(", Upcoming=").append(upc).append(", Cancelled=").append(canc).append(").\n");

            Map<String, Long> byDept = allApts.stream().collect(Collectors.groupingBy(
                    a -> Optional.ofNullable(docProfiles.get(a.getDoctorId())).map(DoctorProfile::getDepartment).orElse("General Medicine"),
                    Collectors.counting()
            ));
            sb.append("Visits by Department: ").append(byDept).append("\n");

            long pendingRx = pharmacyOrders.findAll().stream().filter(o -> "PENDING".equals(o.getStatus())).count();
            BigDecimal dueInr = invoices.findAll().stream()
                    .filter(i -> !"PAID".equals(i.getStatus()))
                    .map(Invoice::getPatientPayableInr)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            sb.append("Pending Pharmacy Orders: ").append(pendingRx).append(" | Pending Billing Due: ₹").append(dueInr).append("\n");
            return sb.toString();
        }

        // PUBLIC directory summary
        sb.append("CarePulse Doctors Directory:\n");
        userMap.values().stream().filter(u -> "DOCTOR".equals(u.getRole())).forEach(d -> {
            DoctorProfile dp = docProfiles.get(d.getId());
            if (dp != null) {
                sb.append("- ").append(d.getName()).append(" | ").append(dp.getDepartment())
                        .append(" | Fee ₹").append(dp.getFeeInr())
                        .append(" | Offline: ").append(dp.getOfflineHours())
                        .append(" | Online: ").append(dp.getOnlineHours() != null ? dp.getOnlineHours() : "Offline only")
                        .append("\n");
            }
        });
        sb.append("New patients register at Reception to receive a UHID login.\n");
        return sb.toString();
    }

    private String buildGroundedFallback(String role, String langName, String message, String context) {
        String preview = trim(context.replace("\n", " · "), 320);
        return "[" + role + " AI Summary · " + langName + "] Based on your authorized CarePulse records: " + preview
                + " (Question: \"" + trim(message, 80) + "\").";
    }

    private String trim(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max) + "…";
    }
}
