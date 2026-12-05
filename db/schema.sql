-- ============================================================================
-- SitePulse Relational Database Schema (PostgreSQL)
-- Enforces strict fleet states, safety lockouts, RBAC, and audit trails.
-- ============================================================================

-- 1. Custom ENUM Types (Restricts columns to exact, valid values only)
CREATE TYPE user_role AS ENUM ('OPERATOR', 'SUPERVISOR', 'FITTER', 'ADMIN');
CREATE TYPE asset_status AS ENUM ('OPERATIONAL', 'CAUTION', 'LOCKED_OUT', 'IN_SERVICE');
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

-- 3. Heavy Plant & Transport Fleet Assets
CREATE TABLE assets (
    plant_id VARCHAR(20) PRIMARY KEY, -- e.g., 'EX-01', 'DT-03', 'RT-01'
    asset_name VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,    -- e.g., 'Excavator', 'Dump Truck', 'Prime Mover'
    current_smu_hours NUMERIC(10, 1) NOT NULL DEFAULT 0 CHECK (current_smu_hours >= 0),
    next_service_smu NUMERIC(10, 1) NOT NULL CHECK (next_service_smu >= current_smu_hours),
    status asset_status NOT NULL DEFAULT 'OPERATIONAL',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Operator Pre-Start Inspections
CREATE TABLE prestarts (
    prestart_id SERIAL PRIMARY KEY,
    plant_id VARCHAR(20) NOT NULL REFERENCES assets(plant_id) ON DELETE RESTRICT,
    operator_id INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    start_smu NUMERIC(10, 1) NOT NULL CHECK (start_smu >= 0),
    checklist_data JSONB NOT NULL, -- Flexible JSON storage for machine-specific checks
    passed_overall BOOLEAN NOT NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Defects & Safety Lockouts (Immutable Audit Trail)
CREATE TABLE lockouts_defects (
    defect_id SERIAL PRIMARY KEY,
    prestart_id INT REFERENCES prestarts(prestart_id) ON DELETE SET NULL,
    plant_id VARCHAR(20) NOT NULL REFERENCES assets(plant_id) ON DELETE RESTRICT,
    reported_by INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    severity defect_severity NOT NULL,
    component VARCHAR(50) NOT NULL, -- e.g., 'Brakes', 'Hydraulics', 'Steering'
    description TEXT NOT NULL,
    is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
    cleared_by INT REFERENCES users(user_id) ON DELETE RESTRICT,
    clearance_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cleared_at TIMESTAMPTZ,
    -- Database rule: If marked resolved, cleared_by and clearance_notes MUST exist
    CONSTRAINT chk_clearance_audit CHECK (
        (is_resolved = FALSE) OR 
        (is_resolved = TRUE AND cleared_by IS NOT NULL AND clearance_notes IS NOT NULL)
    )
);

-- 6. Shift Load Counts & Haulage Telemetry
CREATE TABLE load_logs (
    load_id SERIAL PRIMARY KEY,
    plant_id VARCHAR(20) NOT NULL REFERENCES assets(plant_id) ON DELETE RESTRICT,
    operator_id INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    material_type VARCHAR(50) NOT NULL, -- e.g., 'Overburden', 'Ore', 'Gravel'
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

-- 8. Pre-Aggregated Shift KPIs (Populated by our Python ETL Script)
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

-- 9. Performance Indexes for High-Frequency Queries
CREATE INDEX idx_prestarts_plant_date ON prestarts (plant_id, submitted_at DESC);
CREATE INDEX idx_defects_open_plant ON lockouts_defects (plant_id) WHERE is_resolved = FALSE;
CREATE INDEX idx_load_logs_date_plant ON load_logs (logged_at DESC, plant_id);
CREATE INDEX idx_messages_created ON site_messages (created_at DESC);


-- 1. Why use ON DELETE RESTRICT on foreign keys?
-- 	• Your Answer: "If someone tries to delete a machine (EX-01) or an operator from the database while historical pre-starts or safety lockouts still reference them, PostgreSQL blocks the deletion. In mining and transport, you cannot orphan safety records."
-- 2. Why use a CHECK constraint (chk_clearance_audit) on lockouts_defects?
-- 	• Your Answer: "Even if a bug happens in the application code, the database itself refuses to mark a defect is_resolved = TRUE unless a cleared_by user ID and clearance_notes are provided. Putting business rules inside the database guarantees data integrity."
-- 3. Why use JSONB for checklist_data instead of making 30 separate columns?
-- 	• Your Answer: "An excavator pre-start checks track tension and slew rings, while a triple road train checks air lines, turntables, and trailer brakes. Using JSONB lets each equipment category store its own tailored checklist without altering table schemas, while still keeping core columns like plant_id and start_smu strictly relational."
-- 4. What is a Partial Index (idx_defects_open_plant)?
-- 	• Your Answer: "Over five years, a fleet might log 50,000 defects, but only 5 or 10 are open right now. Adding WHERE is_resolved = FALSE creates a tiny, ultra-fast partial index that only tracks active lockouts, making workshop dashboards load instantaneously."


