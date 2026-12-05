-- Clear existing test data and reset ID counters cleanly
TRUNCATE TABLE 
    daily_shift_kpis, 
    site_messages, 
    load_logs, 
    lockouts_defects, 
    prestarts, 
    assets, 
    users 
RESTART IDENTITY CASCADE;

-- 1. Seed Crew (Operators, Supervisors, Workshop Fitters)
INSERT INTO users (full_name, role, employee_code, is_active) VALUES
('System Automated Monitor', 'ADMIN', 'SYS-000', TRUE),
('Dave Miller', 'SUPERVISOR', 'SUP-101', TRUE),
('Shane O''Connor', 'FITTER', 'FIT-201', TRUE),
('Kieran Patel', 'FITTER', 'FIT-202', TRUE),
('Brett Henderson', 'OPERATOR', 'OP-301', TRUE),
('Sarah Jenkins', 'OPERATOR', 'OP-302', TRUE),
('Tane Williams', 'OPERATOR', 'OP-303', TRUE),
('Liam Vance', 'OPERATOR', 'OP-304', TRUE);

-- 2. Seed Fleet Assets
INSERT INTO assets (plant_id, asset_name, category, current_smu_hours, next_service_smu, status) VALUES
('EX-01', 'Caterpillar 6015B Hydraulic Excavator', 'Excavator', 12450.5, 12500.0, 'OPERATIONAL'),
('EX-02', 'Komatsu PC1250-11 Excavator', 'Excavator', 8482.0, 8500.0, 'OPERATIONAL'),
('DT-01', 'Caterpillar 785D Dump Truck', 'Dump Truck', 18210.0, 18500.0, 'OPERATIONAL'),
('DT-02', 'Caterpillar 785D Dump Truck', 'Dump Truck', 17940.5, 18000.0, 'OPERATIONAL'),
('DT-03', 'Komatsu HD785-7 Dump Truck', 'Dump Truck', 14320.0, 14500.0, 'LOCKED_OUT'),
('DZ-01', 'Caterpillar D10T2 Dozer', 'Dozer', 9715.0, 10000.0, 'CAUTION'),
('WC-01', 'Caterpillar 777G Water Cart', 'Water Cart', 11105.0, 11250.0, 'OPERATIONAL'),
('RT-01', 'Kenworth C509 Triple Road Train', 'Prime Mover', 6490.0, 6500.0, 'OPERATIONAL');

-- 3. Seed Today's Pre-Starts
INSERT INTO prestarts (plant_id, operator_id, start_smu, checklist_data, passed_overall, submitted_at) VALUES
('EX-01', 5, 12450.5, '{"hydraulics": "PASS", "tracks": "PASS", "fire_suppression": "PASS", "estops": "PASS"}', TRUE, CURRENT_DATE + INTERVAL '06 hours 05 minutes'),
('EX-02', 6, 8482.0, '{"hydraulics": "PASS", "tracks": "PASS", "fire_suppression": "PASS", "estops": "PASS"}', TRUE, CURRENT_DATE + INTERVAL '06 hours 08 minutes'),
('DT-01', 7, 18210.0, '{"brakes": "PASS", "steering": "PASS", "tyres": "PASS", "reverse_camera": "PASS"}', TRUE, CURRENT_DATE + INTERVAL '06 hours 12 minutes'),
('DT-03', 8, 14320.0, '{"brakes": "FAIL", "steering": "PASS", "tyres": "PASS", "reverse_camera": "PASS"}', FALSE, CURRENT_DATE + INTERVAL '06 hours 15 minutes'),
('DZ-01', 5, 9715.0, '{"hydraulics": "PASS", "blade_pins": "PASS", "ac_cabin": "FAIL", "estops": "PASS"}', TRUE, CURRENT_DATE + INTERVAL '06 hours 20 minutes');

-- 4. Seed Defects & Active Safety Lockouts
INSERT INTO lockouts_defects (prestart_id, plant_id, reported_by, severity, component, description, is_resolved, created_at) VALUES
(4, 'DT-03', 8, 'CRITICAL_RED', 'Brakes', 'Low park brake accumulator pressure warning active on dash; minor air leak audible near rear axle.', FALSE, CURRENT_DATE + INTERVAL '06 hours 15 minutes'),
(5, 'DZ-01', 5, 'MINOR_AMBER', 'Cab Air Conditioning', 'A/C blowing warm air; tagged for next scheduled service.', FALSE, CURRENT_DATE + INTERVAL '06 hours 20 minutes');

INSERT INTO lockouts_defects (prestart_id, plant_id, reported_by, severity, component, description, is_resolved, cleared_by, clearance_notes, created_at, cleared_at) VALUES
(NULL, 'DT-01', 7, 'CRITICAL_RED', 'Hydraulics', 'Split steering return hose spotted during walkaround.', TRUE, 3, 'Replaced 1-inch high-pressure hydraulic return hose, topped up tank, and bled steering circuit.', CURRENT_DATE - INTERVAL '2 days', CURRENT_DATE - INTERVAL '2 days' + INTERVAL '2 hours');

-- 5. Seed Today's Shift Load Logs
INSERT INTO load_logs (plant_id, operator_id, material_type, tonnage, origin, destination, logged_at) VALUES
('DT-01', 7, 'Overburden', 138.50, 'Pit North Bench 4', 'Waste Dump East', CURRENT_DATE + INTERVAL '07 hours 10 minutes'),
('DT-01', 7, 'Overburden', 141.20, 'Pit North Bench 4', 'Waste Dump East', CURRENT_DATE + INTERVAL '07 hours 42 minutes'),
('DT-01', 7, 'Overburden', 139.00, 'Pit North Bench 4', 'Waste Dump East', CURRENT_DATE + INTERVAL '08 hours 15 minutes'),
('DT-01', 7, 'High-Grade Ore', 144.80, 'Pit North Bench 4', 'ROM Pad Crusher 1', CURRENT_DATE + INTERVAL '08 hours 50 minutes'),
('DT-01', 7, 'High-Grade Ore', 142.10, 'Pit North Bench 4', 'ROM Pad Crusher 1', CURRENT_DATE + INTERVAL '09 hours 25 minutes'),
('DT-02', 8, 'Overburden', 136.40, 'Pit South Cut 2', 'Waste Dump East', CURRENT_DATE + INTERVAL '07 hours 18 minutes'),
('DT-02', 8, 'Overburden', 140.00, 'Pit South Cut 2', 'Waste Dump East', CURRENT_DATE + INTERVAL '07 hours 55 minutes'),
('DT-02', 8, 'High-Grade Ore', 145.50, 'Pit South Cut 2', 'ROM Pad Crusher 1', CURRENT_DATE + INTERVAL '08 hours 32 minutes'),
('DT-02', 8, 'High-Grade Ore', 143.20, 'Pit South Cut 2', 'ROM Pad Crusher 1', CURRENT_DATE + INTERVAL '09 hours 10 minutes'),
('RT-01', 6, 'Crushed Aggregate', 112.00, 'Crusher Stockpile B', 'Port Bulk Shed 4', CURRENT_DATE + INTERVAL '08 hours 00 minutes'),
('RT-01', 6, 'Crushed Aggregate', 114.50, 'Crusher Stockpile B', 'Port Bulk Shed 4', CURRENT_DATE + INTERVAL '11 hours 30 minutes');

-- 6. Seed Site Messages
INSERT INTO site_messages (sender_id, plant_id, priority, body, created_at) VALUES
(2, NULL, 'NORMAL', 'Day Shift Toolbox: Watch haul road intersections near Ramp 3 due to grader maintenance.', CURRENT_DATE + INTERVAL '05 hours 50 minutes'),
(8, 'DT-03', 'LOCKOUT_ALERT', 'CRITICAL LOCKOUT: DT-03 tagged out during pre-start (Brakes). Immediate workshop inspection required.', CURRENT_DATE + INTERVAL '06 hours 15 minutes'),
(3, 'DT-03', 'NORMAL', 'Workshop update: Spare brake valve arriving at 10:30 AM; fitter assigned to Bay 2.', CURRENT_DATE + INTERVAL '07 hours 05 minutes');
