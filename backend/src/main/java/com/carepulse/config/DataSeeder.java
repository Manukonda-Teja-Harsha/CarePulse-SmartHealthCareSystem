package com.carepulse.config;

import com.carepulse.auth.User;
import com.carepulse.auth.UserRepository;
import com.carepulse.clinic.*;
import com.carepulse.pharmacy.*;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

/**
 * Idempotent, batch-optimized CarePulse dataset seeder:
 *  - 1 Admin (ADMIN01), 2 Receptionists (REC001-REC002), 8 Doctors (DOC001-DOC008)
 *  - 28 Indian Patients (UHID000001-UHID000028)
 *  - 30 Appointments across Today + Next 6 days (no slot conflicts)
 *  - 8 Live OPD Queue Tokens
 *  - 26 Clinical Records, Notes & Lab Reports (today)
 *  - 12 Prescriptions + 12 Pharmacy Orders (6 Dispensed w/ INR Invoices + 6 Pending)
 *  - Patient & Doctor Notifications
 */
@Component
public class DataSeeder implements ApplicationRunner {
    private final UserRepository users;
    private final DoctorProfileRepository doctorProfiles;
    private final PatientProfileRepository patientProfiles;
    private final AppointmentRepository appointments;
    private final QueueTokenRepository queueTokens;
    private final ClinicalItemRepository clinicalItems;
    private final PrescriptionRepository prescriptions;
    private final PharmacyOrderRepository pharmacyOrders;
    private final InvoiceRepository invoices;
    private final NotificationRepository notifications;
    private final PasswordEncoder encoder;
    private final ReferenceCache cache;

    public DataSeeder(
            UserRepository users,
            DoctorProfileRepository doctorProfiles,
            PatientProfileRepository patientProfiles,
            AppointmentRepository appointments,
            QueueTokenRepository queueTokens,
            ClinicalItemRepository clinicalItems,
            PrescriptionRepository prescriptions,
            PharmacyOrderRepository pharmacyOrders,
            InvoiceRepository invoices,
            NotificationRepository notifications,
            PasswordEncoder encoder,
            ReferenceCache cache
    ) {
        this.users = users;
        this.doctorProfiles = doctorProfiles;
        this.patientProfiles = patientProfiles;
        this.appointments = appointments;
        this.queueTokens = queueTokens;
        this.clinicalItems = clinicalItems;
        this.prescriptions = prescriptions;
        this.pharmacyOrders = pharmacyOrders;
        this.invoices = invoices;
        this.notifications = notifications;
        this.encoder = encoder;
        this.cache = cache;
    }

    @Override
    public void run(ApplicationArguments args) {
        Map<String, User> byLogin = new LinkedHashMap<>();
        for (User u : users.findAll()) {
            byLogin.put(u.getLoginId().toUpperCase(), u);
        }

        // Pre-hash once per shared staff password for fast startup
        String docHash = encoder.encode("doctor123");
        String recHash = encoder.encode("rec123");

        // 1) Admin + 2 Receptionists
        List<User> newUsers = new ArrayList<>();
        if (!byLogin.containsKey("ADMIN01")) {
            newUsers.add(buildUser("ADMIN01", "Hospital Admin", "admin@carepulse.in", "9800000001", "ADMIN", encoder.encode("admin123"), false));
        }
        if (!byLogin.containsKey("REC001")) {
            newUsers.add(buildUser("REC001", "Anjali Verma", "reception1@carepulse.in", "9800000002", "RECEPTIONIST", recHash, false));
        }
        if (!byLogin.containsKey("REC002")) {
            newUsers.add(buildUser("REC002", "Karan Nair", "reception2@carepulse.in", "9800000003", "RECEPTIONIST", recHash, false));
        }

        // 2) 8 Indian Doctors
        Object[][] doctorDefs = {
                {"DOC001", "Dr. Ananya Rao", "Cardiology", "Interventional Cardiologist", "Clinic 302", "female", 15, 1200, "09:00 AM – 01:00 PM", "02:00 PM – 05:30 PM"},
                {"DOC002", "Dr. Rajesh Kumar", "General Medicine", "General Physician", "Room 104", "male", 10, 500, "09:00 AM – 01:00 PM", "02:00 PM – 05:30 PM"},
                {"DOC003", "Dr. Kavitha Nair", "Neurology", "Consultant Neurologist", "Suite 401", "female", 12, 1000, "09:30 AM – 01:00 PM", "02:30 PM – 05:30 PM"},
                {"DOC004", "Dr. Arjun Mehta", "Orthopedics", "Orthopedic Surgeon", "Room 208", "male", 14, 900, "09:00 AM – 01:00 PM", null},
                {"DOC005", "Dr. Priya Kapoor", "Dermatology", "Consultant Dermatologist", "Suite 215", "female", 9, 700, "10:00 AM – 01:00 PM", "03:00 PM – 05:30 PM"},
                {"DOC006", "Dr. Vikram Desai", "Pediatrics", "Senior Pediatrician", "Room 112", "male", 11, 600, "09:00 AM – 01:00 PM", "02:00 PM – 05:00 PM"},
                {"DOC007", "Dr. Meenakshi Iyer", "ENT", "ENT Specialist", "Room 305", "female", 13, 650, "09:30 AM – 01:00 PM", "02:00 PM – 04:30 PM"},
                {"DOC008", "Dr. Sneha Sharma", "Gynecology", "Obstetrician & Gynecologist", "Suite 310", "female", 10, 800, "09:00 AM – 01:00 PM", "02:30 PM – 05:30 PM"},
        };
        for (Object[] d : doctorDefs) {
            String code = (String) d[0];
            if (!byLogin.containsKey(code)) {
                newUsers.add(buildUser(code, (String) d[1], code.toLowerCase() + "@carepulse.in", "9800010000", "DOCTOR", docHash, false));
            }
        }

        // 3) 28 Indian Patients (UHID000001-UHID000028; password = phone digits)
        String[][] patientDefs = {
                {"UHID000001", "Riya Sharma", "9876543210", "false", "1996-05-14", "O+", "FEMALE", "Hyderabad"},
                {"UHID000002", "Arjun Reddy", "9876543211", "true", "1992-11-08", "B+", "MALE", "Bengaluru"},
                {"UHID000003", "Sneha Patel", "9876543212", "false", "1989-03-22", "A+", "FEMALE", "Chennai"},
                {"UHID000004", "Karthik Nair", "9876543213", "false", "1985-07-19", "O+", "MALE", "Kochi"},
                {"UHID000005", "Meera Iyer", "9876543214", "false", "1994-01-30", "AB+", "FEMALE", "Coimbatore"},
                {"UHID000006", "Rohan Kulkarni", "9876543215", "false", "1990-09-12", "B+", "MALE", "Pune"},
                {"UHID000007", "Divya Menon", "9876543216", "false", "1997-12-03", "A+", "FEMALE", "Thiruvananthapuram"},
                {"UHID000008", "Siddharth Joshi", "9876543217", "false", "1988-04-25", "O-", "MALE", "Mumbai"},
                {"UHID000009", "Ananya Verma", "9876543218", "false", "2001-06-18", "B+", "FEMALE", "Lucknow"},
                {"UHID000010", "Vikram Rao", "9876543219", "false", "1982-02-11", "A+", "MALE", "Visakhapatnam"},
                {"UHID000011", "Priya Subramanian", "9876543220", "false", "1993-08-09", "O+", "FEMALE", "Madurai"},
                {"UHID000012", "Aakash Gupta", "9876543221", "false", "1991-10-15", "AB+", "MALE", "Delhi"},
                {"UHID000013", "Kavya Bhat", "9876543222", "false", "1998-03-04", "A-", "FEMALE", "Mysuru"},
                {"UHID000014", "Nikhil Choudhary", "9876543223", "false", "1986-12-27", "B+", "MALE", "Jaipur"},
                {"UHID000015", "Pooja Deshmukh", "9876543224", "false", "1995-07-02", "O+", "FEMALE", "Nagpur"},
                {"UHID000016", "Suresh Babu", "9876543225", "false", "1979-05-20", "A+", "MALE", "Vijayawada"},
                {"UHID000017", "Lakshmi Narayanan", "9876543226", "false", "1974-09-07", "O+", "FEMALE", "Salem"},
                {"UHID000018", "Deepak Malhotra", "9876543227", "false", "1983-01-16", "B-", "MALE", "Chandigarh"},
                {"UHID000019", "Neha Sinha", "9876543228", "false", "1999-04-12", "O+", "FEMALE", "Patna"},
                {"UHID000020", "Tarun Shetty", "9876543229", "false", "1992-08-29", "A+", "MALE", "Mangaluru"},
                {"UHID000021", "Shruti Pillai", "9876543230", "false", "1990-11-21", "AB-", "FEMALE", "Kottayam"},
                {"UHID000022", "Harish Kumar", "9876543231", "false", "1984-06-05", "B+", "MALE", "Warangal"},
                {"UHID000023", "Tanvi Agarwal", "9876543232", "false", "1996-02-14", "O+", "FEMALE", "Ahmedabad"},
                {"UHID000024", "Manish Tiwari", "9876543233", "false", "1987-10-08", "A+", "MALE", "Bhopal"},
                {"UHID000025", "Geetha Krishnan", "9876543234", "false", "1981-03-19", "B+", "FEMALE", "Thrissur"},
                {"UHID000026", "Abhishek Mishra", "9876543235", "false", "1994-09-26", "O+", "MALE", "Varanasi"},
                {"UHID000027", "Sowmya Reddy", "9876543236", "false", "1995-12-10", "A+", "FEMALE", "Guntur"},
                {"UHID000028", "Varun Hegde", "9876543237", "false", "1991-05-03", "O-", "MALE", "Hubballi"},
        };
        for (String[] p : patientDefs) {
            if (!byLogin.containsKey(p[0])) {
                newUsers.add(buildUser(p[0], p[1], p[0].toLowerCase() + "@patient.in", p[2], "PATIENT", encoder.encode(p[2]), Boolean.parseBoolean(p[3])));
            }
        }

        if (!newUsers.isEmpty()) {
            for (User saved : users.saveAll(newUsers)) {
                byLogin.put(saved.getLoginId().toUpperCase(), saved);
            }
        }

        // Batch Doctor Profiles
        Set<Long> existingDocIds = new HashSet<>();
        doctorProfiles.findAll().forEach(dp -> existingDocIds.add(dp.getUserId()));
        List<DoctorProfile> newDocProfiles = new ArrayList<>();
        for (Object[] d : doctorDefs) {
            User u = byLogin.get((String) d[0]);
            if (u != null && !existingDocIds.contains(u.getId())) {
                DoctorProfile dp = new DoctorProfile();
                dp.setUserId(u.getId());
                dp.setDepartment((String) d[2]);
                dp.setSpecialty((String) d[3]);
                dp.setQualifications("MBBS, MD");
                dp.setRoom((String) d[4]);
                dp.setGender((String) d[5]);
                dp.setExperienceYears((Integer) d[6]);
                dp.setFeeInr((Integer) d[7]);
                dp.setRating(BigDecimal.valueOf(4.85));
                dp.setOfflineHours((String) d[8]);
                dp.setOnlineHours((String) d[9]);
                dp.setOfflineSlots("[\"09:00 AM\",\"09:30 AM\",\"10:00 AM\",\"10:30 AM\",\"11:00 AM\",\"11:30 AM\"]");
                dp.setOnlineSlots(d[9] != null ? "[\"02:00 PM\",\"02:30 PM\",\"03:00 PM\",\"03:30 PM\",\"04:00 PM\",\"04:30 PM\"]" : "[]");
                newDocProfiles.add(dp);
            }
        }
        if (!newDocProfiles.isEmpty()) doctorProfiles.saveAll(newDocProfiles);

        // Batch Patient Profiles
        Set<Long> existingPatIds = new HashSet<>();
        patientProfiles.findAll().forEach(pp -> existingPatIds.add(pp.getUserId()));
        List<PatientProfile> newPatProfiles = new ArrayList<>();
        for (String[] p : patientDefs) {
            User u = byLogin.get(p[0]);
            if (u != null && !existingPatIds.contains(u.getId())) {
                PatientProfile pp = new PatientProfile();
                pp.setUserId(u.getId());
                pp.setDob(p[4]);
                pp.setBloodGroup(p[5]);
                pp.setGender(p[6]);
                pp.setAddress(p[7]);
                newPatProfiles.add(pp);
            }
        }
        if (!newPatProfiles.isEmpty()) patientProfiles.saveAll(newPatProfiles);

        List<User> docList = Arrays.stream(doctorDefs).map(d -> byLogin.get((String) d[0])).toList();
        List<User> patList = Arrays.stream(patientDefs).map(p -> byLogin.get(p[0])).toList();

        // 4) Past 7 working days (COMPLETED history) + Next 7 days (up to 15 consultations/day) — conflict-free!
        Random rng = new Random(20261221L);
        LocalDate today = LocalDate.now();
        String[] offlineTimes = {"09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM"};
        String[] onlineTimes = {"02:00 PM", "02:30 PM", "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM"};
        String[] reasons = {
                "Cardiac review & BP check", "Fever & cough follow-up", "Migraine evaluation",
                "Knee pain consultation", "Skin rash assessment", "Child immunization check",
                "Sinus congestion review", "Routine prenatal checkup", "Diabetes HbA1c review",
                "Thyroid panel consultation", "Lipid & cholesterol review", "General wellness exam"
        };

        List<Appointment> existingApts = appointments.findAll();
        Set<String> usedSlots = new HashSet<>();
        Map<LocalDate, Integer> countByDate = new HashMap<>();
        for (Appointment a : existingApts) {
            usedSlots.add(a.getDoctorId() + "|" + a.getAppointmentDate() + "|" + a.getStartTime());
            countByDate.merge(a.getAppointmentDate(), 1, Integer::sum);
        }

        List<Appointment> batchApts = new ArrayList<>();

        // Last 7 working days (skipping Sunday): 20–24 random COMPLETED appointments per day
        List<LocalDate> pastWorkDays = new ArrayList<>();
        LocalDate cursor = today.minusDays(1);
        while (pastWorkDays.size() < 7) {
            if (cursor.getDayOfWeek() != DayOfWeek.SUNDAY) {
                pastWorkDays.add(cursor);
            }
            cursor = cursor.minusDays(1);
        }
        for (LocalDate day : pastWorkDays) {
            int current = countByDate.getOrDefault(day, 0);
            int target = 20 + rng.nextInt(5); // 20..24 patients per working day
            int attempts = 0;
            while (current < target && attempts < 120) {
                attempts++;
                User doc = docList.get(rng.nextInt(docList.size()));
                boolean isVideo = rng.nextBoolean() && !doc.getLoginId().equals("DOC004");
                String[] slots = isVideo ? onlineTimes : offlineTimes;
                String time = pickFreeSlot(doc.getId(), day, slots, usedSlots);
                if (time == null) continue;
                User pat = patList.get(rng.nextInt(patList.size()));
                Appointment apt = buildApt(pat.getId(), doc.getId(), day, time, isVideo ? "VIDEO" : "IN_PERSON", reasons[rng.nextInt(reasons.length)]);
                apt.setStatus("COMPLETED");
                batchApts.add(apt);
                current++;
            }
        }

        // Today + Next 6 days (7 days total): 12–15 CONFIRMED consultations each day
        for (int offset = 0; offset <= 6; offset++) {
            LocalDate date = today.plusDays(offset);
            int current = countByDate.getOrDefault(date, 0);
            int target = 12 + rng.nextInt(4); // 12..15 consultations per day
            int attempts = 0;
            while (current < target && attempts < 100) {
                attempts++;
                User doc = docList.get(rng.nextInt(docList.size()));
                boolean isVideo = rng.nextInt(10) < 4 && !doc.getLoginId().equals("DOC004");
                String[] slots = isVideo ? onlineTimes : offlineTimes;
                String time = pickFreeSlot(doc.getId(), date, slots, usedSlots);
                if (time == null) continue;
                User pat = patList.get(rng.nextInt(patList.size()));
                batchApts.add(buildApt(pat.getId(), doc.getId(), date, time, isVideo ? "VIDEO" : "IN_PERSON", reasons[rng.nextInt(reasons.length)]));
                current++;
            }
        }
        if (!batchApts.isEmpty()) {
            appointments.saveAll(batchApts);
        }

        // 5) 8 Live OPD Queue Tokens
        if (queueTokens.count() < 8) {
            long start = queueTokens.count() + 1;
            List<QueueToken> batchTokens = new ArrayList<>();
            String[] statuses = {"IN_CONSULT", "CALLED", "WAITING", "WAITING", "WAITING", "WAITING", "DONE", "DONE"};
            for (int i = (int) start - 1; i < 8; i++) {
                QueueToken qt = new QueueToken();
                qt.setTokenNo(String.format("OPD-%03d", i + 1));
                qt.setPatientId(patList.get(i).getId());
                qt.setDoctorId(docList.get(i % 4).getId());
                qt.setVisitType(i % 3 == 0 ? "In-Person · Follow-up" : "In-Person · Walk-In");
                qt.setStatus(statuses[i]);
                if ("CALLED".equals(statuses[i])) qt.setSignaledAt(Instant.now());
                batchTokens.add(qt);
            }
            if (!batchTokens.isEmpty()) queueTokens.saveAll(batchTokens);
        }

        // 6) 26 Clinical Records, Notes & Lab Reports (today)
        if (clinicalItems.count() < 26) {
            int existing = (int) clinicalItems.count();
            String[][] clinicalDefs = {
                    {"LAB", "Complete Blood Count (CBC)", "Hemoglobin 13.8 g/dL, WBC 6.9 K/uL, Platelets 250 K/uL.", "NORMAL"},
                    {"LAB", "Lipid Panel", "Total Cholesterol 218 mg/dL, LDL 142 mg/dL, HDL 52 mg/dL.", "ATTENTION"},
                    {"LAB", "HbA1c Diabetes Screen", "HbA1c 6.1% — borderline pre-diabetic range.", "ATTENTION"},
                    {"LAB", "Thyroid Profile (TSH)", "TSH 2.4 mIU/L, Free T4 1.2 ng/dL.", "NORMAL"},
                    {"LAB", "Vitamin D (25-OH)", "18 ng/mL — mild insufficiency noted.", "ATTENTION"},
                    {"LAB", "Liver Function Test (LFT)", "SGOT 24 U/L, SGPT 28 U/L, Bilirubin 0.8 mg/dL.", "NORMAL"},
                    {"LAB", "Renal Function Test (KFT)", "Creatinine 0.9 mg/dL, Urea 24 mg/dL.", "NORMAL"},
                    {"LAB", "ECG 12-Lead Report", "Normal sinus rhythm, HR 74 bpm, no ST changes.", "NORMAL"},
                    {"LAB", "Chest X-Ray PA View", "Clear lung fields, normal cardiothoracic ratio.", "NORMAL"},
                    {"LAB", "Comprehensive Metabolic Panel", "Sample collected; results processing in central lab.", "PENDING"},
                    {"NOTE", "OPD Cardiology Consultation", "Mild exertion dyspnea evaluated; BP 134/86 mmHg. Advised lifestyle changes.", "NORMAL"},
                    {"NOTE", "General Fever Follow-up", "Temperature subsided to 98.6°F; hydration and rest maintained.", "NORMAL"},
                    {"NOTE", "Migraine Management Review", "Headache frequency reduced with sleep hygiene & magnesium.", "NORMAL"},
                    {"NOTE", "Knee Osteoarthritis Assessment", "Mild medial tenderness; physiotherapy 3x/week recommended.", "NORMAL"},
                    {"NOTE", "Dermatology Eczema Check", "Skin barrier improved with emollient regimen.", "NORMAL"},
                    {"NOTE", "Pediatric Growth Review", "Height & weight tracking at 65th percentile; vaccines current.", "NORMAL"},
                    {"NOTE", "ENT Allergic Rhinitis Note", "Saline nasal spray effective; follow up in 3 weeks.", "NORMAL"},
                    {"NOTE", "Antenatal Care Visit", "Fetal heart sounds normal; iron & calcium continued.", "NORMAL"},
                    {"RECORD", "Annual Health Check Summary", "Comprehensive executive screening completed — follow-up lipid advice.", "NORMAL"},
                    {"RECORD", "Post-Viral Recovery Certificate", "Fit to resume work after 5 days rest.", "NORMAL"},
                    {"RECORD", "Hypertension Baseline Record", "Home BP log started; twice-daily readings advised.", "NORMAL"},
                    {"RECORD", "Allergy Profile Summary", "Dust mite & seasonal pollen sensitivity documented.", "NORMAL"},
                    {"RECORD", "Immunization Record Update", "Seasonal influenza vaccine administered today.", "NORMAL"},
                    {"RECORD", "Physiotherapy Progress Sheet", "Range of motion improved by 20% over 2 weeks.", "NORMAL"},
                    {"RECORD", "Ophthalmology Vision Screen", "20/20 corrected vision; no retinal strain.", "NORMAL"},
                    {"RECORD", "Nutrition & Diet Plan", "Low-sodium DASH-style Indian meal plan provided.", "NORMAL"},
            };
            List<ClinicalItem> batchItems = new ArrayList<>();
            for (int i = existing; i < clinicalDefs.length; i++) {
                String[] def = clinicalDefs[i];
                ClinicalItem ci = new ClinicalItem();
                ci.setPatientId(patList.get(i % patList.size()).getId());
                ci.setDoctorId(docList.get(i % docList.size()).getId());
                ci.setItemType(def[0]);
                ci.setTitle(def[1]);
                ci.setContent(def[2]);
                ci.setStatus(def[3]);
                batchItems.add(ci);
            }
            if (!batchItems.isEmpty()) clinicalItems.saveAll(batchItems);
        }

        // 6b) Random historical clinical records across the last 7 working days (10–14/day)
        if (clinicalItems.count() < 100) {
            String[][] histTemplates = {
                    {"LAB", "Complete Blood Count (CBC)", "Hemoglobin 13.6 g/dL, WBC 7.1 K/uL, Platelets 240 K/uL.", "NORMAL"},
                    {"LAB", "Lipid Panel", "Total Cholesterol 212 mg/dL, LDL 138 mg/dL, HDL 54 mg/dL.", "ATTENTION"},
                    {"LAB", "Fasting Blood Glucose", "98 mg/dL — within healthy reference range.", "NORMAL"},
                    {"LAB", "Thyroid TSH Screen", "TSH 2.8 mIU/L — euthyroid status.", "NORMAL"},
                    {"LAB", "Vitamin D3 Assay", "19 ng/mL — supplementation recommended.", "ATTENTION"},
                    {"NOTE", "OPD Follow-up Review", "Symptoms improving; vitals stable (BP 124/80 mmHg).", "NORMAL"},
                    {"NOTE", "Medication Adherence Check", "Patient tolerating prescribed regimen without side effects.", "NORMAL"},
                    {"NOTE", "Lifestyle Counseling Note", "Advised 30 min daily walk & low-sodium diet.", "NORMAL"},
                    {"RECORD", "Outpatient Visit Summary", "Evaluation completed; routine review scheduled in 2 weeks.", "NORMAL"},
                    {"RECORD", "Screening Wellness Record", "Baseline vitals, BMI, and preventive checklist recorded.", "NORMAL"},
            };
            ZoneId ist = ZoneId.of("Asia/Kolkata");
            List<ClinicalItem> histBatch = new ArrayList<>();
            for (LocalDate day : pastWorkDays) {
                int recsForDay = 10 + rng.nextInt(5); // 10..14 clinical records per working day
                for (int r = 0; r < recsForDay; r++) {
                    String[] tpl = histTemplates[rng.nextInt(histTemplates.length)];
                    ClinicalItem ci = new ClinicalItem();
                    ci.setPatientId(patList.get(rng.nextInt(patList.size())).getId());
                    ci.setDoctorId(docList.get(rng.nextInt(docList.size())).getId());
                    ci.setItemType(tpl[0]);
                    ci.setTitle(tpl[1]);
                    ci.setContent(tpl[2]);
                    ci.setStatus(tpl[3]);
                    ci.setCreatedAt(day.atTime(9 + rng.nextInt(8), rng.nextInt(60)).atZone(ist).toInstant());
                    histBatch.add(ci);
                }
            }
            if (!histBatch.isEmpty()) clinicalItems.saveAll(histBatch);
        }

        // 7) 12 Prescriptions + 12 Pharmacy Orders (6 Dispensed + 6 INR Invoices, 6 Pending)
        if (prescriptions.count() < 12) {
            String[][] rxDefs = {
                    {"RX-CP202601", "Telmisartan 40mg", "1 tablet", "Once daily", "30 days", "PENDING", "30", "12.00"},
                    {"RX-CP202602", "Atorvastatin 10mg", "1 tablet", "At bedtime", "30 days", "DISPENSED", "30", "14.00"},
                    {"RX-CP202603", "Paracetamol 650mg", "1 tablet", "SOS fever", "5 days", "DISPENSED", "15", "4.00"},
                    {"RX-CP202604", "Metformin 500mg", "1 tablet", "Twice daily", "30 days", "DISPENSED", "60", "8.00"},
                    {"RX-CP202605", "Vitamin D3 60000 IU", "1 sachet", "Once weekly", "8 weeks", "DISPENSED", "8", "35.00"},
                    {"RX-CP202606", "Montelukast 10mg", "1 tablet", "Once nightly", "15 days", "PENDING", "15", "11.00"},
                    {"RX-CP202607", "Pantoprazole 40mg", "1 capsule", "Before breakfast", "14 days", "DISPENSED", "14", "9.00"},
                    {"RX-CP202608", "Azithromycin 500mg", "1 tablet", "Once daily", "3 days", "DISPENSED", "3", "40.00"},
                    {"RX-CP202609", "Amlodipine 5mg", "1 tablet", "Once daily", "30 days", "PENDING", "30", "10.00"},
                    {"RX-CP202610", "Cetirizine 10mg", "1 tablet", "At bedtime", "10 days", "PENDING", "10", "5.00"},
                    {"RX-CP202611", "Sumatriptan 50mg", "1 tablet", "At headache onset", "10 days", "PENDING", "10", "28.00"},
                    {"RX-CP202612", "Calcium + D3", "1 tablet", "After lunch", "30 days", "PENDING", "30", "11.00"},
            };
            Set<String> existingRxCodes = new HashSet<>();
            prescriptions.findAll().forEach(r -> existingRxCodes.add(r.getVerificationCode()));

            for (int i = 0; i < rxDefs.length; i++) {
                String[] r = rxDefs[i];
                if (existingRxCodes.contains(r[0])) continue;

                User pat = patList.get(i % patList.size());
                User doc = docList.get(i % docList.size());
                Prescription rx = new Prescription();
                rx.setPatientId(pat.getId());
                rx.setDoctorId(doc.getId());
                rx.setMedicine(r[1]);
                rx.setDosage(r[2]);
                rx.setFrequency(r[3]);
                rx.setDuration(r[4]);
                rx.setNotes("Follow physician instructions. Store in a cool, dry place.");
                rx.setVerificationCode(r[0]);
                rx.setDispenseStatus(r[5]);
                rx = prescriptions.save(rx);

                int qty = Integer.parseInt(r[6]);
                BigDecimal unit = new BigDecimal(r[7]);
                PharmacyOrder po = new PharmacyOrder();
                po.setPrescriptionId(rx.getId());
                po.setStatus(r[5]);
                po.setQuantity(qty);
                po.setUnitPriceInr(unit);
                if ("DISPENSED".equals(r[5])) {
                    po.setBatchNumber("CP-" + (2501 + i));
                    po.setDispensedAt(Instant.now());
                }
                pharmacyOrders.save(po);

                if ("DISPENSED".equals(r[5])) {
                    BigDecimal total = unit.multiply(BigDecimal.valueOf(qty)).setScale(2, RoundingMode.HALF_UP);
                    BigDecimal ins = total.multiply(BigDecimal.valueOf(0.70)).setScale(2, RoundingMode.HALF_UP);
                    BigDecimal pay = total.subtract(ins);
                    Invoice inv = new Invoice();
                    inv.setPatientId(pat.getId());
                    inv.setPrescriptionId(rx.getId());
                    inv.setVerificationCode("INV-CP" + String.format("%04d", 2026 + i));
                    inv.setItemsJson("[{\"name\":\"" + r[1] + "\",\"qty\":" + qty + ",\"unitPrice\":" + unit + "}]");
                    inv.setTotalInr(total);
                    inv.setInsuranceCoveredInr(ins);
                    inv.setPatientPayableInr(pay);
                    inv.setStatus(i % 2 == 0 ? "PAID" : "ISSUED");
                    invoices.save(inv);
                }
            }
        }

        // 8) Seed welcome notifications once
        if (notifications.count() == 0) {
            List<Notification> batchNotifs = new ArrayList<>();
            for (int i = 0; i < 6; i++) {
                Notification n = new Notification();
                n.setUserId(patList.get(i).getId());
                n.setTitle("Appointment Reminder");
                n.setMessage("Your CarePulse consultation is confirmed. Please arrive 10 minutes early or join video on time.");
                batchNotifs.add(n);
            }
            notifications.saveAll(batchNotifs);
        }

        cache.evictAll();
        System.out.println("CarePulse DataSeeder: ready (users=" + users.count()
                + ", appointments=" + appointments.count()
                + ", clinical=" + clinicalItems.count()
                + ", rx=" + prescriptions.count()
                + ", invoices=" + invoices.count() + ").");
    }

    private String pickFreeSlot(Long docId, LocalDate date, String[] slots, Set<String> usedSlots) {
        for (String s : slots) {
            String key = docId + "|" + date + "|" + s;
            if (!usedSlots.contains(key)) {
                usedSlots.add(key);
                return s;
            }
        }
        return null;
    }

    private User buildUser(String loginId, String name, String email, String phone, String role, String hash, boolean mustChange) {
        User u = new User();
        u.setLoginId(loginId);
        u.setName(name);
        u.setEmail(email);
        u.setPhone(phone);
        u.setRole(role);
        u.setPasswordHash(hash);
        u.setMustChangePassword(mustChange);
        u.setActive(true);
        return u;
    }

    private Appointment buildApt(Long patientId, Long doctorId, LocalDate date, String time, String mode, String reason) {
        Appointment a = new Appointment();
        a.setPatientId(patientId);
        a.setDoctorId(doctorId);
        a.setAppointmentDate(date);
        a.setStartTime(time);
        a.setMode(mode);
        a.setStatus("CONFIRMED");
        a.setReason(reason);
        a.setActiveSlotFlag((byte) 1);
        return a;
    }
}
