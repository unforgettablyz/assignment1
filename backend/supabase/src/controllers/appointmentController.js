const crypto = require('crypto');
const pool = require('../config/db.js');

const PURPOSE_CATEGORIES = ['Academic', 'Career', 'Personal', 'Other'];
const STATUSES = ['Pending', 'Approved', 'Rejected'];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

// DATE and TIME are cast to text so a UTC+8 date never shifts back a day in JSON.
// TIMESTAMP columns are cast to timestamptz so pg reads them in the zone that wrote them
// (the database session zone), not the Node process zone, and JSON gets the true instant.
const APPOINTMENT_COLUMNS = `
  a.id, a.student_id, a.preferred_date::text AS preferred_date,
  to_char(a.preferred_time, 'HH24:MI') AS preferred_time,
  a.purpose_category, a.status, a.processed_by,
  a.processed_at::timestamptz AS processed_at,
  a.created_at::timestamptz AS created_at, a.updated_at::timestamptz AS updated_at
`;

// FB-04: the admin list's sort options. The `sort` query only selects a key here; these fixed
// strings are the only text ever placed into ORDER BY. Ties fall back to newest submission.
// Must match ADMIN_SORT_OPTIONS in frontend appointmentService.js.
const ADMIN_SORTS = {
  submitted_desc: 'a.created_at DESC, a.id DESC',
  submitted_asc: 'a.created_at ASC, a.id ASC',
  preferred_date: 'a.preferred_date ASC, a.preferred_time ASC, a.created_at DESC, a.id DESC',
  student_no: 'u.student_no ASC NULLS LAST, a.created_at DESC, a.id DESC',
};
const DEFAULT_ADMIN_SORT = 'submitted_desc';

// FB-04: the admin list can be filtered to one faculty. Full names as stored in users.faculty.
// Must match FACULTY_OPTIONS in frontend appointmentService.js.
const UPSI_FACULTIES = [
  'Fakulti Bahasa dan Komunikasi',
  'Fakulti Komputeran dan Meta-Teknologi',
  'Fakulti Muzik dan Seni Persembahan',
  'Fakulti Pembangunan Manusia',
  'Fakulti Pengurusan dan Ekonomi',
  'Fakulti Sains dan Matematik',
  'Fakulti Sains Kemanusiaan',
  'Fakulti Sains Sukan dan Kejurulatihan',
  'Fakulti Seni, Kelestarian dan Industri Kreatif',
];

const cleanString = (value) => (typeof value === 'string' ? value.trim() : '');

const isValidDate = (value) => {
  if (!DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

// Checks the fields that are present ('' means not given). Returns an error message or null.
const validateAppointmentFields = ({ preferredDate, preferredTime, purposeCategory }) => {
  if (preferredDate && !isValidDate(preferredDate)) {
    return 'preferred_date must be a valid date in YYYY-MM-DD format';
  }
  if (preferredTime && !TIME_PATTERN.test(preferredTime)) {
    return 'preferred_time must be in HH:MM format';
  }
  if (purposeCategory && !PURPOSE_CATEGORIES.includes(purposeCategory)) {
    return `purpose_category must be one of: ${PURPOSE_CATEGORIES.join(', ')}`;
  }
  return null;
};

// Today's date in Malaysia as YYYY-MM-DD. Validated dates compare correctly as strings.
const todayInMalaysia = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());

const PAST_DATE = { message: 'preferred_date cannot be in the past' };

// Loads one appointment owned by the student, or null if it does not exist or is not theirs.
const loadOwnAppointment = async (id, studentId) => {
  const result = await pool.query(
    `SELECT ${APPOINTMENT_COLUMNS}
     FROM appointments a
     WHERE a.id = $1 AND a.student_id = $2`,
    [id, studentId]
  );
  return result.rows[0] || null;
};

const NOT_FOUND = { message: 'Appointment not found' };
const NOT_PENDING_CHANGE = { message: 'Only Pending appointments can be changed' };

// GET /api/appointments — the logged-in student's own appointments
exports.getMyAppointments = async (req, res, next) => {
  try {
    const studentId = req.user.sub;

    const result = await pool.query(
      `SELECT ${APPOINTMENT_COLUMNS}
       FROM appointments a
       WHERE a.student_id = $1
       ORDER BY a.created_at DESC, a.id DESC`,
      [studentId]
    );

    res.status(200).json({ appointments: result.rows });
  } catch (error) {
    next(error);
  }
};

// POST /api/appointments — FR2 add appointment (always starts Pending)
exports.createAppointment = async (req, res, next) => {
  try {
    const studentId = req.user.sub;
    const {
      preferred_date: rawDate,
      preferred_time: rawTime,
      purpose_category: rawCategory,
    } = req.body || {};

    const preferredDate = cleanString(rawDate);
    const preferredTime = cleanString(rawTime);
    const purposeCategory = cleanString(rawCategory);

    if (!preferredDate || !preferredTime || !purposeCategory) {
      return res.status(400).json({
        message: 'preferred_date, preferred_time and purpose_category are required',
      });
    }
    const invalid = validateAppointmentFields({ preferredDate, preferredTime, purposeCategory });
    if (invalid) {
      return res.status(400).json({ message: invalid });
    }
    if (preferredDate < todayInMalaysia()) {
      return res.status(400).json(PAST_DATE);
    }

    const id = `apt_${crypto.randomUUID()}`;

    const result = await pool.query(
      `INSERT INTO appointments AS a (id, student_id, preferred_date, preferred_time, purpose_category)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${APPOINTMENT_COLUMNS}`,
      [id, studentId, preferredDate, preferredTime, purposeCategory]
    );

    res.status(201).json({ message: 'Appointment created', appointment: result.rows[0] });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(400).json({ message: 'Unknown student' });
    }
    next(error);
  }
};

// GET /api/appointments/:id — one of the student's own appointments
exports.getAppointmentById = async (req, res, next) => {
  try {
    const appointment = await loadOwnAppointment(req.params.id, req.user.sub);
    if (!appointment) {
      return res.status(404).json(NOT_FOUND);
    }
    res.status(200).json({ appointment });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/appointments/:id — FR4 update a Pending appointment (only the fields given)
exports.updateAppointment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const studentId = req.user.sub;
    const {
      preferred_date: rawDate,
      preferred_time: rawTime,
      purpose_category: rawCategory,
    } = req.body || {};

    const preferredDate = cleanString(rawDate);
    const preferredTime = cleanString(rawTime);
    const purposeCategory = cleanString(rawCategory);

    if (!preferredDate && !preferredTime && !purposeCategory) {
      return res.status(400).json({
        message: 'Provide preferred_date, preferred_time or purpose_category to update',
      });
    }
    const invalid = validateAppointmentFields({ preferredDate, preferredTime, purposeCategory });
    if (invalid) {
      return res.status(400).json({ message: invalid });
    }

    const existing = await loadOwnAppointment(id, studentId);
    if (!existing) {
      return res.status(404).json(NOT_FOUND);
    }
    if (existing.status !== 'Pending') {
      return res.status(400).json(NOT_PENDING_CHANGE);
    }
    // Only a changed date must not be in the past, so a Pending appointment whose date has
    // passed can still have its time or purpose edited.
    if (
      preferredDate &&
      preferredDate !== existing.preferred_date &&
      preferredDate < todayInMalaysia()
    ) {
      return res.status(400).json(PAST_DATE);
    }

    const result = await pool.query(
      `UPDATE appointments AS a
       SET preferred_date = COALESCE($1, a.preferred_date),
           preferred_time = COALESCE($2, a.preferred_time),
           purpose_category = COALESCE($3, a.purpose_category),
           updated_at = NOW()
       WHERE a.id = $4 AND a.student_id = $5 AND a.status = 'Pending'
       RETURNING ${APPOINTMENT_COLUMNS}`,
      [preferredDate || null, preferredTime || null, purposeCategory || null, id, studentId]
    );

    // No row: it was processed between the check above and this update.
    if (result.rows.length === 0) {
      return res.status(400).json(NOT_PENDING_CHANGE);
    }

    res.status(200).json({ message: 'Appointment updated', appointment: result.rows[0] });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/appointments/:id — FR3 delete a Pending appointment
exports.deleteAppointment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const studentId = req.user.sub;

    const existing = await loadOwnAppointment(id, studentId);
    if (!existing) {
      return res.status(404).json(NOT_FOUND);
    }
    if (existing.status !== 'Pending') {
      return res.status(400).json(NOT_PENDING_CHANGE);
    }

    const result = await pool.query(
      `DELETE FROM appointments
       WHERE id = $1 AND student_id = $2 AND status = 'Pending'`,
      [id, studentId]
    );

    if (result.rowCount === 0) {
      return res.status(400).json(NOT_PENDING_CHANGE);
    }

    res.status(200).json({ message: 'Appointment deleted' });
  } catch (error) {
    next(error);
  }
};

// GET /api/admin-appointments?status=Pending&faculty=...&sort=student_no — admin list with each
// student's name, student number and faculty (FB-03), optionally one faculty only, in the
// chosen order (FB-04)
exports.getAdminAppointments = async (req, res, next) => {
  try {
    const query = req.query || {};
    const status = cleanString(query.status);
    const faculty = cleanString(query.faculty);
    const sort = cleanString(query.sort) || DEFAULT_ADMIN_SORT;

    if (status && !STATUSES.includes(status)) {
      return res.status(400).json({ message: `status must be one of: ${STATUSES.join(', ')}` });
    }
    if (faculty && !UPSI_FACULTIES.includes(faculty)) {
      return res.status(400).json({ message: 'faculty must be one of the UPSI faculties' });
    }
    if (!Object.hasOwn(ADMIN_SORTS, sort)) {
      return res.status(400).json({
        message: `sort must be one of: ${Object.keys(ADMIN_SORTS).join(', ')}`,
      });
    }

    const params = [];
    const conditions = [];
    if (status) {
      params.push(status);
      conditions.push(`a.status = $${params.length}`);
    }
    if (faculty) {
      params.push(faculty);
      conditions.push(`u.faculty = $${params.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await pool.query(
      `SELECT ${APPOINTMENT_COLUMNS}, u.name AS student_name, u.student_no, u.faculty
       FROM appointments a
       JOIN users u ON u.id = a.student_id
       ${where}
       ORDER BY ${ADMIN_SORTS[sort]}`,
      params
    );

    res.status(200).json({ appointments: result.rows });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/admin-appointments/:id/process — FR5 approve or reject a Pending appointment
exports.processAppointment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const adminId = req.user.sub;
    const decision = cleanString((req.body || {}).decision);

    if (decision !== 'Approved' && decision !== 'Rejected') {
      return res.status(400).json({ message: 'decision must be Approved or Rejected' });
    }

    // One atomic statement, so an appointment can only ever be processed once.
    const result = await pool.query(
      `UPDATE appointments AS a
       SET status = $1, processed_by = $2, processed_at = NOW(), updated_at = NOW()
       WHERE a.id = $3 AND a.status = 'Pending'
       RETURNING ${APPOINTMENT_COLUMNS}`,
      [decision, adminId, id]
    );

    if (result.rows.length === 0) {
      const exists = await pool.query('SELECT 1 FROM appointments WHERE id = $1', [id]);
      if (exists.rows.length === 0) {
        return res.status(404).json(NOT_FOUND);
      }
      return res.status(400).json({ message: 'Only Pending appointments can be processed' });
    }

    res.status(200).json({
      message: decision === 'Approved' ? 'Appointment approved' : 'Appointment rejected',
      appointment: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
};
