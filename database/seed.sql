-- SheCare Seed Data
-- Seed Roles
INSERT INTO roles (id, name, description) VALUES
(1, 'user', 'General public user seeking facilities'),
(2, 'facility_owner', 'Facility owner managing and updating facilities'),
(3, 'admin', 'Administrator verifying and managing the platform')
ON CONFLICT (id) DO NOTHING;

-- Seed Categories
INSERT INTO facility_categories (id, code, name, icon, description) VALUES
(1, 'restroom', 'Restrooms', 'toilet', 'Clean, accessible, women-friendly restrooms'),
(2, 'products', 'Menstrual Products', 'shopping-bag', 'Sanitary pads, tampons, cups vending machines & dispensaries'),
(3, 'water', 'Water Facilities', 'droplet', 'Potable and running wash water for hygiene'),
(4, 'hygiene', 'Hygiene Facilities', 'sparkles', 'Handwash stations, sanitizer dispensers, and soap'),
(5, 'disposal', 'Disposal Facilities', 'trash-2', 'Incinerators, hygienic bin disposal units'),
(6, 'healthcare', 'Healthcare Facilities', 'heart-pulse', 'Clinics, pharmacies, and primary health centers'),
(7, 'support', 'Menstrual Support Services', 'users', 'Counseling, peer support, and educational kiosks')
ON CONFLICT (id) DO NOTHING;

-- Seed Services
INSERT INTO services (id, code, name, icon, description) VALUES
(1, 'restroom', 'Restrooms', 'toilet', 'Women-friendly clean restroom available'),
(2, 'products', 'Menstrual Products', 'package', 'Sanitary napkins / menstrual items available'),
(3, 'water', 'Water', 'droplets', 'Continuous clean water supply'),
(4, 'hygiene', 'Hygiene Facilities', 'sparkles', 'Soap, sanitizer and wash stations'),
(5, 'disposal', 'Disposal Units', 'trash-2', 'Incinerator or sanitary waste bin'),
(6, 'healthcare', 'Healthcare Support', 'heart-pulse', 'Nurse, first-aid or medical assistance'),
(7, 'support', 'Menstrual Support', 'users', 'Helpline or physical support guidance')
ON CONFLICT (id) DO NOTHING;
