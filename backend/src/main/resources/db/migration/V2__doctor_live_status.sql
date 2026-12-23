-- Add live OPD clinic status & delay broadcast fields to doctor_profiles
-- Separate ALTER statements ensure 100% portability across TiDB Cloud, MySQL 8, and H2.
ALTER TABLE doctor_profiles ADD COLUMN clinic_status VARCHAR(24) NOT NULL DEFAULT 'ON_TIME';
ALTER TABLE doctor_profiles ADD COLUMN delay_minutes INT NOT NULL DEFAULT 0;
ALTER TABLE doctor_profiles ADD COLUMN status_note VARCHAR(160);
