-- CarePulse Hospital Information System — V1 Schema (MySQL 8 / TiDB Cloud / H2 compatible)

CREATE TABLE users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    login_id VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(160),
    phone VARCHAR(24),
    role VARCHAR(20) NOT NULL, -- ADMIN | RECEPTIONIST | DOCTOR | PATIENT
    password_hash VARCHAR(255) NOT NULL,
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    preferred_language VARCHAR(10) NOT NULL DEFAULT 'en',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE doctor_profiles (
    user_id BIGINT PRIMARY KEY,
    specialty VARCHAR(120) NOT NULL,
    department VARCHAR(80) NOT NULL,
    qualifications VARCHAR(160),
    room VARCHAR(60),
    gender VARCHAR(12) NOT NULL DEFAULT 'male',
    experience_years INT NOT NULL DEFAULT 5,
    fee_inr INT NOT NULL DEFAULT 500,
    rating DECIMAL(3, 2) NOT NULL DEFAULT 4.80,
    offline_hours VARCHAR(60),
    online_hours VARCHAR(60),
    offline_slots TEXT, -- JSON array of time slot strings
    online_slots TEXT,  -- JSON array of time slot strings
    bio TEXT,
    CONSTRAINT fk_doc_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE patient_profiles (
    user_id BIGINT PRIMARY KEY,
    dob VARCHAR(20),
    blood_group VARCHAR(10),
    gender VARCHAR(16),
    address VARCHAR(255),
    CONSTRAINT fk_pat_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE appointments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    patient_id BIGINT NOT NULL,
    doctor_id BIGINT NOT NULL,
    appointment_date DATE NOT NULL,
    start_time VARCHAR(20) NOT NULL,
    mode VARCHAR(30) NOT NULL DEFAULT 'IN_PERSON', -- IN_PERSON | VIDEO
    status VARCHAR(24) NOT NULL DEFAULT 'CONFIRMED', -- CONFIRMED | COMPLETED | CANCELLED
    reason VARCHAR(255),
    -- Atomic double-booking lock: 1 while active, NULL when cancelled (SQL allows multiple NULLs)
    active_slot_flag TINYINT DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_apt_patient FOREIGN KEY (patient_id) REFERENCES users (id),
    CONSTRAINT fk_apt_doctor FOREIGN KEY (doctor_id) REFERENCES users (id),
    CONSTRAINT uk_doctor_active_slot UNIQUE (doctor_id, appointment_date, start_time, active_slot_flag)
);

CREATE TABLE queue_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    token_no VARCHAR(24) NOT NULL,
    patient_id BIGINT NOT NULL,
    doctor_id BIGINT NOT NULL,
    visit_type VARCHAR(60) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'WAITING', -- WAITING | CALLED | IN_CONSULT | DONE
    signaled_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_qt_patient FOREIGN KEY (patient_id) REFERENCES users (id),
    CONSTRAINT fk_qt_doctor FOREIGN KEY (doctor_id) REFERENCES users (id)
);

CREATE TABLE clinical_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    patient_id BIGINT NOT NULL,
    doctor_id BIGINT NOT NULL,
    item_type VARCHAR(20) NOT NULL, -- RECORD | NOTE | LAB
    title VARCHAR(180) NOT NULL,
    content TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'NORMAL',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ci_patient FOREIGN KEY (patient_id) REFERENCES users (id),
    CONSTRAINT fk_ci_doctor FOREIGN KEY (doctor_id) REFERENCES users (id)
);

CREATE TABLE prescriptions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    patient_id BIGINT NOT NULL,
    doctor_id BIGINT NOT NULL,
    medicine VARCHAR(160) NOT NULL,
    dosage VARCHAR(80),
    frequency VARCHAR(80),
    duration VARCHAR(80),
    notes TEXT,
    verification_code VARCHAR(40) NOT NULL UNIQUE,
    dispense_status VARCHAR(24) NOT NULL DEFAULT 'PENDING', -- PENDING | DISPENSED
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_rx_patient FOREIGN KEY (patient_id) REFERENCES users (id),
    CONSTRAINT fk_rx_doctor FOREIGN KEY (doctor_id) REFERENCES users (id)
);

CREATE TABLE pharmacy_orders (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    prescription_id BIGINT NOT NULL UNIQUE,
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING', -- PENDING | DISPENSED
    batch_number VARCHAR(40),
    quantity INT NOT NULL DEFAULT 30,
    unit_price_inr DECIMAL(10, 2) NOT NULL DEFAULT 12.00,
    dispensed_at TIMESTAMP NULL,
    CONSTRAINT fk_po_rx FOREIGN KEY (prescription_id) REFERENCES prescriptions (id)
);

CREATE TABLE invoices (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    patient_id BIGINT NOT NULL,
    prescription_id BIGINT,
    verification_code VARCHAR(40) NOT NULL UNIQUE,
    items_json TEXT,
    total_inr DECIMAL(10, 2) NOT NULL,
    insurance_covered_inr DECIMAL(10, 2) NOT NULL,
    patient_payable_inr DECIMAL(10, 2) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'ISSUED', -- ISSUED | PAID
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_inv_patient FOREIGN KEY (patient_id) REFERENCES users (id),
    CONSTRAINT fk_inv_rx FOREIGN KEY (prescription_id) REFERENCES prescriptions (id)
);

CREATE TABLE notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    title VARCHAR(160) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
