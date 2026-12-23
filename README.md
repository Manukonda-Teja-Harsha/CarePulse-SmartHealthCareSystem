# CarePulse — Smart Health Care System

> One live hospital platform connecting **Patients, Doctors, Receptionists, and Admins**.

---

## Problems Solved

- **Blind waiting rooms:** Patients don't know if doctors are on time or delayed.
- **Double bookings:** Two patients can accidentally claim the same slot.
- **Disconnected desks:** Reception, doctors, and pharmacy work in silos.
- **Unverifiable slips:** Paper prescriptions and bills are easy to fake.
- **Language barriers:** Regional patients struggle with English-only portals.
- **Mixed visit modes:** Online and in-person slots clash without clear windows.
- **Unsafe AI replies:** Generic bots leak private info and give long essays.

---

## How They Are Solved Optimally

| Problem | Solution |
| :--- | :--- |
| **Waiting delays** | 1-tap live status (`On Time`, `+15m`, `+30m`, `Emergency`) pushes instant banners to patients. |
| **Double bookings** | Atomic slot lock blocks duplicate doctor/date/time bookings at the source. |
| **Desk-to-room gaps** | 1-tap *Send Next Patient* signal + all-or-nothing pharmacy dispense synced to doctor, patient, and billing. |
| **Fraudulent slips** | Unique QR verification code on every prescription and invoice. |
| **Language barrier** | Full 6-language experience (English, Telugu, Hindi, Kannada, Malayalam, Tamil) with voice input and playback. |
| **Visit mode clash** | Separate online and offline doctor windows; video consults open side by side. |
| **Slow / unsafe AI** | Role-scoped assistant (private per role) with cached context and crisp 1–3 sentence answers. |

---

## Architecture

```mermaid
flowchart LR
    P[Patient] --> G[Role & Privacy Gate]
    D[Doctor] --> G
    R[Receptionist] --> G
    A[Admin] --> G

    G --> C[Booking · Queue · Records]
    G --> PH[Pharmacy · INR Billing]
    G --> AI[Role-Scoped AI]
    G --> RT[Live Broadcast Hub]

    C --> DB[(Cloud Hospital Store)]
    PH --> DB
    AI --> DB
    QR[QR Verify] --> DB

    C -. instant updates .-> RT
    PH -. instant updates .-> RT
    RT -. live sync .-> P & D & R & A
```

---

## Visit Flow

```mermaid
sequenceDiagram
    actor Patient
    actor Reception
    actor Doctor
    actor Pharmacy

    Reception->>Patient: Issue UHID + temp password
    Patient->>Doctor: Book locked online/offline slot
    Doctor-->>Patient: Live delay or on-time alert
    Doctor->>Reception: Signal "Send Next Patient"
    Doctor->>Pharmacy: Send Rx with QR code
    Pharmacy-->>Patient: Dispensed status + INR bill + QR
    Pharmacy-->>Doctor: Dispensed confirmation
```

---

## Portals at a Glance

- **Patient:** Live delay alerts, OPD token, records, Rx/bills with QR, video call, private AI.
- **Doctor:** 7-day schedule, live status toggle, queue signal, clinical notes/labs, Rx, clinical AI.
- **Reception:** Fast UHID intake, doctor-filtered OPD queue, incoming signals, booking.
- **Admin:** Live visit charts, department cause filter, doctor stats drawer, pharmacy & billing.

---

## Future Improvements

- SMS / WhatsApp alerts for delays, tokens, and prescriptions.
- Guaranteed server-side native voice playback on every device.
- Online UPI / card payments and instant insurance verification.
- Scan / PDF uploads for diagnostic reports.
- Pharmacy stock expiry alerts and multi-branch hospital support.
- Full exportable audit logs for hospital accreditation.

---

See [CREDENTIALS.md](CREDENTIALS.md) for demo login IDs.
