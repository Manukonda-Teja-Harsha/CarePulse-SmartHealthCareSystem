# CarePulse — Smart Hospital Management System

A dark MacBook-styled **React JS** (Vite + Tailwind CSS + Framer Motion + Recharts + Zustand) 4-role healthcare frontend, ready to connect to a **Java 21 + Spring Boot 3 + MySQL 8 + SSE + Spring AI** backend.

## Key Features
- **4-Role Hospital Workflow:** Admin (`ADMIN01`), Receptionist (`REC001`), Doctor (`DOC001–DOC008`), and Patient (`UHID000001+` with forced first-login password reset).
- **Real-Time Multi-Tab Sync:** Live OPD queue, prescription dispense updates, and offline "Signal Reception: Send Next" alerts via `BroadcastChannel` (ready to swap to SSE).
- **Online Video Consultations & Offline Queue:** Real WebRTC side-by-side popup windows for online appointments; Receptionist queue signaling for in-person visits.
- **Double-Booking Lock & Separate Timings:** Distinct online/offline doctor schedules with live booked-slot locking.
- **Closed-Loop Pharmacy & INR Billing (`₹`):** Prescription → Pharmacy dispense → synced Patient/Doctor records + auto INR invoice + QR verification (`/verify/:code`).
- **6-Language UI & Voice AI:** Full translation across English, Telugu, Hindi, Kannada, Malayalam, and Tamil with English-pivot AI and Web Speech API voice input/output.
- **Custom Dark Controls:** Frosted-glass `MacSelect` dropdowns, `DatePicker` calendar with appointment dots, and `TimePicker` across all pages.

## Quick Start

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Demo Credentials (`carepulse-his-db-v6`)
- **Admin:** `ADMIN01` / `admin123`
- **Receptionist:** `REC001` / `rec123`
- **Doctor:** `DOC001` / `doctor123`
- **Patient:** `UHID000001` / `9876543210` (active) · `UHID000002` / `9876543211` (forced password reset)

## Build & Lint

```bash
npm --prefix frontend run build
npm --prefix frontend run lint
```
