TRUNCATE TABLE 
    daily_shift_kpis, site_messages, load_logs, lockouts_defects, prestarts, assets, users 
RESTART IDENTITY CASCADE;

-- 1. Seed Crew
INSERT INTO users (full_name, role, employee_code, is_active) VALUES
('System Automated Monitor', 'ADMIN', 'SYS-000', TRUE),
('Dave Miller', 'SUPERVISOR', 'SUP-101', TRUE),
('Shane O''Connor', 'FITTER', 'FIT-201', TRUE),
('Kieran Patel', 'FITTER', 'FIT-202', TRUE),
('Brett Henderson', 'OPERATOR', 'OP-301', TRUE),
('Sarah Jenkins', 'OPERATOR', 'OP-302', TRUE),
('Tane Williams', 'OPERATOR', 'OP-303', TRUE),
('Liam Vance', 'OPERATOR', 'OP-304', TRUE);

-- 2. Seed Earthmoving, Prime Movers (PM), Rigid Trucks (TK) & Trailers (TR)
INSERT INTO assets (plant_id, asset_name, asset_class, category, rated_capacity_tonnes, current_smu_hours, next_service_smu, status) VALUES
-- Earthmoving Plant
('EX-01', 'Caterpillar 6015B Hydraulic Excavator', 'POWERED_PLANT', 'Excavator', NULL, 12450.5, 12500.0, 'OPERATIONAL'),
('EX-02', 'Komatsu PC1250-11 Excavator', 'POWERED_PLANT', 'Excavator', NULL, 8482.0, 8500.0, 'OPERATIONAL'),
('DT-01', 'Caterpillar 785D Dump Truck', 'POWERED_PLANT', 'Dump Truck', 150.0, 18210.0, 18500.0, 'OPERATIONAL'),
('DT-03', 'Komatsu HD785-7 Dump Truck', 'POWERED_PLANT', 'Dump Truck', 100.0, 14320.0, 14500.0, 'LOCKED_OUT'),
('DZ-01', 'Caterpillar D10T2 Dozer', 'POWERED_PLANT', 'Dozer', NULL, 9715.0, 10000.0, 'CAUTION'),
('WC-01', 'Caterpillar 777G Water Cart', 'POWERED_PLANT', 'Water Cart', 75.0, 11105.0, 11250.0, 'OPERATIONAL'),

-- Prime Movers (PM) & Rigid Trucks (TK)
('PM-01', 'Kenworth C509 Prime Mover', 'POWERED_PLANT', 'Prime Mover', NULL, 6490.0, 6500.0, 'OPERATIONAL'),
('PM-02', 'Mack Titan Tri-Axle Heavy Haulage Prime Mover', 'POWERED_PLANT', 'Tri-Axle Prime Mover', NULL, 4120.0, 4500.0, 'OPERATIONAL'),
('TK-01', 'Volvo FMX 8x4 Rigid Service & Fuel Truck', 'POWERED_PLANT', 'Rigid Truck', 18.0, 5310.0, 5500.0, 'OPERATIONAL'),

-- Separate Trailers (TR): Tippers, Belly Dumpers & Low Loaders
('TR-01', 'Howard Porter Tri-Axle End Tipper', 'TRAILER', 'End Tipper', 42.0, 3200.0, 3500.0, 'OPERATIONAL'),
('TR-02', 'Bruce Rock Side Tipper (Lead)', 'TRAILER', 'Side Tipper', 45.0, 4850.0, 5000.0, 'OPERATIONAL'),
('TR-03', 'Haulmore Belly Dumper', 'TRAILER', 'Belly Dumper', 48.0, 2910.0, 3000.0, 'OPERATIONAL'),
('TR-04', 'Drake 3x8 Swingwing Low Loader (50t)', 'TRAILER', 'Low Loader', 50.0, 1950.0, 2250.0, 'OPERATIONAL'),
('TR-05', 'Drake 4x8 Steerable Low Loader + Dolly (100t)', 'TRAILER', 'Low Loader', 100.0, 1420.0, 1750.0, 'OPERATIONAL');

-- 3. Seed Today's Pre-Starts (Showing PM-01 paired with Side Tipper TR-02, and PM-02 paired with 100t Low Loader TR-05)
INSERT INTO prestarts (plant_id, trailer_id, operator_id, start_smu, checklist_data, passed_overall, submitted_at) VALUES
('EX-01', NULL, 5, 12450.5, '{"hydraulics": "PASS", "tracks": "PASS", "fire_suppression": "PASS", "estops": "PASS"}', TRUE, CURRENT_DATE + INTERVAL '06 hours 05 minutes'),
('DT-01', NULL, 7, 18210.0, '{"brakes": "PASS", "steering": "PASS", "tyres": "PASS", "reverse_camera": "PASS"}', TRUE, CURRENT_DATE + INTERVAL '06 hours 12 minutes'),
('DT-03', NULL, 8, 14320.0, '{"brakes": "FAIL", "steering": "PASS", "tyres": "PASS", "reverse_camera": "PASS"}', FALSE, CURRENT_DATE + INTERVAL '06 hours 15 minutes'),
('PM-01', 'TR-02', 6, 6490.0, '{"turntable": "PASS", "air_lines": "PASS", "trailer_brakes": "PASS", "tyres": "PASS"}', TRUE, CURRENT_DATE + INTERVAL '06 hours 22 minutes'),
('PM-02', 'TR-05', 5, 4120.0, '{"tri_axle_air": "PASS", "gooseneck_hydraulics": "PASS", "oversize_flags_beacons": "PASS", "chains_binders": "PASS"}', TRUE, CURRENT_DATE + INTERVAL '06 hours 30 minutes');

-- 4. Seed Defects & Active Safety Lockouts
INSERT INTO lockouts_defects (prestart_id, plant_id, reported_by, severity, component, description, is_resolved, created_at) VALUES
(3, 'DT-03', 8, 'CRITICAL_RED', 'Brakes', 'Low park brake accumulator pressure warning active on dash; air leak near rear axle.', FALSE, CURRENT_DATE + INTERVAL '06 hours 15 minutes'),
(NULL, 'DZ-01', 5, 'MINOR_AMBER', 'Cab Air Conditioning', 'A/C blowing warm air; tagged for next scheduled service.', FALSE, CURRENT_DATE + INTERVAL '06 hours 20 minutes');

-- 5. Seed Today's Shift Load Logs (Dump Trucks + Prime Mover/Trailer Haulage + Low Loader Float)
INSERT INTO load_logs (plant_id, trailer_id, operator_id, material_type, tonnage, origin, destination, logged_at) VALUES
('DT-01', NULL, 7, 'Overburden', 138.50, 'Pit North Bench 4', 'Waste Dump East', CURRENT_DATE + INTERVAL '07 hours 10 minutes'),
('DT-01', NULL, 7, 'High-Grade Ore', 144.80, 'Pit North Bench 4', 'ROM Pad Crusher 1', CURRENT_DATE + INTERVAL '08 hours 50 minutes'),
('PM-01', 'TR-02', 6, 'Crushed Aggregate', 44.50, 'Crusher Stockpile B', 'Port Bulk Shed 4', CURRENT_DATE + INTERVAL '08 hours 00 minutes'),
('PM-01', 'TR-02', 6, 'Crushed Aggregate', 45.00, 'Crusher Stockpile B', 'Port Bulk Shed 4', CURRENT_DATE + INTERVAL '10 hours 15 minutes'),
('PM-02', 'TR-05', 5, 'Heavy Plant Float (EX-02)', 92.00, 'Main Workshop Yard', 'Pit South Cut 2', CURRENT_DATE + INTERVAL '09 hours 00 minutes');

-- 6. Seed Site Messages
INSERT INTO site_messages (sender_id, plant_id, priority, body, created_at) VALUES
(2, NULL, 'NORMAL', 'Day Shift Toolbox: Oversize float movement (PM-02 + TR-05) departing Workshop Yard at 09:00 with pilot escort.', CURRENT_DATE + INTERVAL '05 hours 50 minutes'),
(8, 'DT-03', 'LOCKOUT_ALERT', 'CRITICAL LOCKOUT: DT-03 tagged out during pre-start (Brakes). Immediate workshop inspection required.', CURRENT_DATE + INTERVAL '06 hours 15 minutes');
