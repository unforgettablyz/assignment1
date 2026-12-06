-- Test accounts (testing only). Password for every account: Password123
-- Students are Sanrio characters in UPSI faculties. Upserts, so re-running this file
-- on an existing database applies new names, student numbers and faculties.
INSERT INTO users (id, name, email, password_hash, role, student_no, faculty) VALUES
  ('usr_01', 'Hello Kitty', 'student@test.edu.my', '$2b$12$OO.bYj2EfZX8fIxP9NC.NuGspA4XEKo1eq41z5KQKfbW4U7BomCBe', 'student', 'D20231000001', 'Fakulti Komputeran dan Meta-Teknologi'),
  ('usr_02', 'My Melody', 'student2@test.edu.my', '$2b$12$OO.bYj2EfZX8fIxP9NC.NuGspA4XEKo1eq41z5KQKfbW4U7BomCBe', 'student', 'D20231000002', 'Fakulti Bahasa dan Komunikasi'),
  ('usr_03', 'Gudetama', 'admin@test.edu.my', '$2b$12$OO.bYj2EfZX8fIxP9NC.NuGspA4XEKo1eq41z5KQKfbW4U7BomCBe', 'admin', NULL, NULL),
  ('usr_04', 'Kuromi', 'kuromi@test.edu.my', '$2b$12$OO.bYj2EfZX8fIxP9NC.NuGspA4XEKo1eq41z5KQKfbW4U7BomCBe', 'student', 'D20221000004', 'Fakulti Muzik dan Seni Persembahan'),
  ('usr_05', 'Cinnamoroll', 'cinnamoroll@test.edu.my', '$2b$12$OO.bYj2EfZX8fIxP9NC.NuGspA4XEKo1eq41z5KQKfbW4U7BomCBe', 'student', 'D20221000005', 'Fakulti Sains dan Matematik'),
  ('usr_06', 'Pompompurin', 'pompompurin@test.edu.my', '$2b$12$OO.bYj2EfZX8fIxP9NC.NuGspA4XEKo1eq41z5KQKfbW4U7BomCBe', 'student', 'D20241000006', 'Fakulti Pengurusan dan Ekonomi'),
  ('usr_07', 'Pochacco', 'pochacco@test.edu.my', '$2b$12$OO.bYj2EfZX8fIxP9NC.NuGspA4XEKo1eq41z5KQKfbW4U7BomCBe', 'student', 'D20241000007', 'Fakulti Sains Sukan dan Kejurulatihan'),
  ('usr_08', 'Keroppi', 'keroppi@test.edu.my', '$2b$12$OO.bYj2EfZX8fIxP9NC.NuGspA4XEKo1eq41z5KQKfbW4U7BomCBe', 'student', 'D20231000008', 'Fakulti Pembangunan Manusia'),
  ('usr_09', 'Badtz-Maru', 'badtzmaru@test.edu.my', '$2b$12$OO.bYj2EfZX8fIxP9NC.NuGspA4XEKo1eq41z5KQKfbW4U7BomCBe', 'student', 'D20221000009', 'Fakulti Seni, Kelestarian dan Industri Kreatif')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  email = EXCLUDED.email,
  role = EXCLUDED.role,
  student_no = EXCLUDED.student_no,
  faculty = EXCLUDED.faculty,
  updated_at = NOW();

-- Sample appointments: some processed (read-only rule), most Pending across faculties.
-- Preferred dates are relative to today, so the demo never shows past bookings.
-- Submitted order, appointment-date order, student-ID order and faculty order all differ,
-- so each admin sort (FB-04) shows a visibly different list.
-- Upserts restore this demo state on re-run; rows created by the app (apt_<uuid>) are untouched.
INSERT INTO appointments (id, student_id, preferred_date, preferred_time, purpose_category, status, processed_by, processed_at, created_at) VALUES
  ('apt_01', 'usr_01', CURRENT_DATE + 6, '10:00', 'Academic', 'Pending', NULL, NULL, NOW() - INTERVAL '5 days'),
  ('apt_02', 'usr_01', CURRENT_DATE + 3, '14:30', 'Career', 'Pending', NULL, NULL, NOW() - INTERVAL '4 days'),
  ('apt_03', 'usr_01', CURRENT_DATE + 2, '09:00', 'Personal', 'Approved', 'usr_03', NOW(), NOW() - INTERVAL '3 days'),
  ('apt_04', 'usr_02', CURRENT_DATE + 4, '11:00', 'Other', 'Rejected', 'usr_03', NOW(), NOW() - INTERVAL '2 days'),
  ('apt_05', 'usr_02', CURRENT_DATE + 9, '15:00', 'Academic', 'Pending', NULL, NULL, NOW() - INTERVAL '1 day'),
  ('apt_06', 'usr_04', CURRENT_DATE + 1, '11:30', 'Personal', 'Pending', NULL, NULL, NOW() - INTERVAL '20 hours'),
  ('apt_07', 'usr_05', CURRENT_DATE + 5, '09:30', 'Academic', 'Pending', NULL, NULL, NOW() - INTERVAL '60 hours'),
  ('apt_08', 'usr_06', CURRENT_DATE + 2, '16:00', 'Career', 'Pending', NULL, NULL, NOW() - INTERVAL '10 hours'),
  ('apt_09', 'usr_07', CURRENT_DATE + 8, '10:30', 'Other', 'Pending', NULL, NULL, NOW() - INTERVAL '30 hours'),
  ('apt_10', 'usr_08', CURRENT_DATE + 4, '14:00', 'Personal', 'Pending', NULL, NULL, NOW() - INTERVAL '6 days'),
  ('apt_11', 'usr_09', CURRENT_DATE + 7, '12:00', 'Career', 'Pending', NULL, NULL, NOW() - INTERVAL '2 hours'),
  ('apt_12', 'usr_04', CURRENT_DATE + 10, '09:00', 'Academic', 'Pending', NULL, NULL, NOW() - INTERVAL '50 hours')
ON CONFLICT (id) DO UPDATE SET
  student_id = EXCLUDED.student_id,
  preferred_date = EXCLUDED.preferred_date,
  preferred_time = EXCLUDED.preferred_time,
  purpose_category = EXCLUDED.purpose_category,
  status = EXCLUDED.status,
  processed_by = EXCLUDED.processed_by,
  processed_at = EXCLUDED.processed_at,
  created_at = EXCLUDED.created_at,
  updated_at = NOW();
