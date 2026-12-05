-- ============================================================================
-- SitePulse Relational Database Schema (PostgreSQL)
-- Supports Powered Plant (EX, DT, DZ, WC, PM, TK) & Separate Trailers (TR)
-- ============================================================================

DROP TABLE IF EXISTS daily_shift_kpis, site_messages, load_logs, lockouts_defects, prestarts, assets, users CASCADE;
DROP TYPE IF EXISTS user_role, asset_status, asset_class, defect_severity, message_priority CASCADE;

-- 1. Custom ENUM Types
CREATE TYPE user_role AS ENUM ('OPERATOR', 'SUPERVISOR', 'FITTER', 'ADMIN');
CREATE TYPE asset_status AS ENUM ('OPERATIONAL', 'CAUTION', 'LOCKED_OUT', 'IN_SERVICE');
CREATE TYPE asset_class AS ENUM ('POWERED_PLANT', 'TRAILER');
CREATE TYPE defect_severity AS ENUM ('MINOR_AMBER', 'CRITICAL_RED');
CREATE TYPE message_priority AS ENUM ('NORMAL', 'URGENT', 'LOCKOUT_ALERT');

-- 2. Personnel & Role-Based Access Control (RBAC)
CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    role user_role NOT NULL,
    employee_code VARCHAR(20) UNIQUE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Fleet Assets (Earthmoving, Prime Movers, Rigid Trucks & Separate Trailers)
-- Prefixes: EX (Excavator), DT (Dump Truck), DZ (Dozer), WC (Water Cart),
--           PM (Prime Mover), TK (Rigid Truck), TR (Trailers: Tippers & Low Loaders)
CREATE TABLE assets (
    plant_id VARCHAR(20) PRIMARY KEY,
    asset_name VARCHAR(100) NOT NULL,
    asset_class asset_class NOT NULL DEFAULT 'POWERED_PLANT',
    category VARCHAR(50) NOT NULL, -- e.g., 'Prime Mover', 'Tri-Axle Prime Mover', 'Side Tipper', 'Belly Dumper', 'End Tipper', 'Low Loader'
    rated_capacity_tonnes NUMERIC(6, 1), -- Useful for 50t / 100t Low Loaders & Tippers
    current_smu_hours NUMERIC(10, 1) NOT NULL DEFAULT 0 CHECK (current_smu_hours >= 0),
    next_service_smu NUMERIC(10, 1) NOT NULL CHECK (next_service_smu >= current_smu_hours),
    status asset_status NOT NULL DEFAULT 'OPERATIONAL',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Operator Pre-Start Inspections (Supports Truck + Hooked Trailer)
CREATE TABLE prestarts (
    prestart_id SERIAL PRIMARY KEY,
    plant_id VARCHAR(20) NOT NULL REFERENCES assets(plant_id) ON DELETE RESTRICT,
    trailer_id VARCHAR(20) REFERENCES assets(plant_id) ON DELETE RESTRICT, -- Optional hooked trailer
    operator_id INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    start_smu NUMERIC(10, 1) NOT NULL CHECK (start_smu >= 0),
    checklist_data JSONB NOT NULL,
    passed_overall BOOLEAN NOT NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Defects & Safety Lockouts (Can tag out either Prime Mover OR a specific Trailer)
CREATE TABLE lockouts_defects (
    defect_id SERIAL PRIMARY KEY,
    prestart_id INT REFERENCES prestarts(prestart_id) ON DELETE SET NULL,
    plant_id VARCHAR(20) NOT NULL REFERENCES assets(plant_id) ON DELETE RESTRICT,
    reported_by INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    severity defect_severity NOT NULL,
    component VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
    cleared_by INT REFERENCES users(user_id) ON DELETE RESTRICT,
    clearance_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cleared_at TIMESTAMPTZ,
    CONSTRAINT chk_clearance_audit CHECK (
        (is_resolved = FALSE) OR 
        (is_resolved = TRUE AND cleared_by IS NOT NULL AND clearance_notes IS NOT NULL)
    )
);

-- 6. Shift Load Counts & Haulage Telemetry
CREATE TABLE load_logs (
    load_id SERIAL PRIMARY KEY,
    plant_id VARCHAR(20) NOT NULL REFERENCES assets(plant_id) ON DELETE RESTRICT,
    trailer_id VARCHAR(20) REFERENCES assets(plant_id) ON DELETE RESTRICT,
    operator_id INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    material_type VARCHAR(50) NOT NULL, -- e.g., 'Overburden', 'Ore', 'Excavator Float (EX-01)'
    tonnage NUMERIC(6, 2) NOT NULL CHECK (tonnage > 0),
    origin VARCHAR(100) NOT NULL,
    destination VARCHAR(100) NOT NULL,
    logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Internal Operational Messaging & Lockout Broadcasts
CREATE TABLE site_messages (
    message_id SERIAL PRIMARY KEY,
    sender_id INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    plant_id VARCHAR(20) REFERENCES assets(plant_id) ON DELETE SET NULL,
    priority message_priority NOT NULL DEFAULT 'NORMAL',
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Pre-Aggregated Shift KPIs (Populated by Python ETL Script)
CREATE TABLE daily_shift_kpis (
    kpi_id SERIAL PRIMARY KEY,
    shift_date DATE NOT NULL,
    shift_type VARCHAR(10) NOT NULL CHECK (shift_type IN ('DAY', 'NIGHT')),
    plant_id VARCHAR(20) NOT NULL REFERENCES assets(plant_id) ON DELETE CASCADE,
    total_loads INT NOT NULL DEFAULT 0,
    total_tonnes NUMERIC(10, 2) NOT NULL DEFAULT 0,
    tonnes_per_hour NUMERIC(8, 2) NOT NULL DEFAULT 0,
    hours_to_service NUMERIC(10, 1) NOT NULL,
    service_alert_triggered BOOLEAN NOT NULL DEFAULT FALSE,
    open_defects_count INT NOT NULL DEFAULT 0,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (shift_date, shift_type, plant_id)
);

-- 9. Performance Indexes
CREATE INDEX idx_prestarts_plant_date ON prestarts (plant_id, submitted_at DESC);
CREATE INDEX idx_defects_open_plant ON lockouts_defects (plant_id) WHERE is_resolved = FALSE;
CREATE INDEX idx_load_logs_date_plant ON load_logs (logged_at DESC, plant_id);
CREATE INDEX idx_messages_created ON site_messages (created_at DESC);
