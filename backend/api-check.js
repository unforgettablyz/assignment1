// API checks for the running backend. Usage: start the server (npm start), then npm test.
// Uses only Node built-ins (fetch, assert). Creates its own appointments, so it can run repeatedly.
const assert = require('node:assert/strict');

const BASE_URL = 'http://localhost:8000/api';
const PASSWORD = 'Password123';

const checks = [];
const tokens = {};
const createdIds = [];

const check = (name, fn) => {
  checks.push({ name, fn });
};

const api = async (method, path, token, body) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  return { status: res.status, body: parsed };
};

const login = async (email) => {
  if (tokens[email]) return tokens[email];
  const { status, body } = await api('POST', '/auth/login', null, { email, password: PASSWORD });
  assert.equal(status, 200, `login ${email}`);
  tokens[email] = body.token;
  return body.token;
};

const createAppointment = async (token, overrides = {}) => {
  const { status, body } = await api('POST', '/appointments', token, {
    preferred_date: '2026-12-10',
    preferred_time: '10:00',
    purpose_category: 'Academic',
    ...overrides,
  });
  assert.equal(status, 201, 'create appointment');
  createdIds.push(body.appointment.id);
  return body.appointment;
};

// ---------- FB-01: newest submission first ----------

check('student list is newest submission first', async () => {
  const t = await login('student@test.edu.my');
  const first = await createAppointment(t, { preferred_date: '2026-12-31' });
  const second = await createAppointment(t, { preferred_date: '2026-12-01' });
  const { status, body } = await api('GET', '/appointments', t);
  assert.equal(status, 200);
  assert.equal(body.appointments[0].id, second.id);
  assert.equal(body.appointments[1].id, first.id);
});

check('admin list is newest submission first', async () => {
  const s = await login('student2@test.edu.my');
  const a = await login('admin@test.edu.my');
  const created = await createAppointment(s, { preferred_date: '2026-12-02' });
  const { body } = await api('GET', '/admin-appointments?status=Pending', a);
  assert.equal(body.appointments[0].id, created.id);
});

check('created_at is the real current instant', async () => {
  const t = await login('student@test.edu.my');
  const created = await createAppointment(t);
  const drift = Math.abs(Date.now() - new Date(created.created_at).getTime());
  assert.ok(drift < 2 * 60 * 1000, `created_at off by ${Math.round(drift / 60000)} min`);
});

// ---------- FR3, FR4: student view, update, delete ----------

check('GET own appointment → 200', async () => {
  const t = await login('student@test.edu.my');
  const c = await createAppointment(t);
  const r = await api('GET', `/appointments/${c.id}`, t);
  assert.equal(r.status, 200);
  assert.equal(r.body.appointment.id, c.id);
});

check("other student's appointment → 404 (GET, PATCH, DELETE)", async () => {
  const t = await login('student@test.edu.my');
  for (const [m, body] of [['GET'], ['PATCH', { preferred_time: '09:00' }], ['DELETE']]) {
    const r = await api(m, '/appointments/apt_04', t, body);
    assert.equal(r.status, 404, m);
    assert.equal(r.body.message, 'Appointment not found');
  }
});

check('unknown id → 404', async () => {
  const t = await login('student@test.edu.my');
  assert.equal((await api('GET', '/appointments/apt_nope', t)).status, 404);
});

check('PATCH Pending updates only given fields', async () => {
  const t = await login('student@test.edu.my');
  const c = await createAppointment(t, { preferred_time: '10:00', purpose_category: 'Career' });
  const r = await api('PATCH', `/appointments/${c.id}`, t, { preferred_time: '14:30' });
  assert.equal(r.status, 200);
  assert.equal(r.body.message, 'Appointment updated');
  assert.equal(r.body.appointment.preferred_time, '14:30');
  assert.equal(r.body.appointment.purpose_category, 'Career');
  assert.equal(r.body.appointment.preferred_date, c.preferred_date);
});

check('PATCH with no fields → 400', async () => {
  const t = await login('student@test.edu.my');
  const c = await createAppointment(t);
  assert.equal((await api('PATCH', `/appointments/${c.id}`, t, {})).status, 400);
  assert.equal((await api('PATCH', `/appointments/${c.id}`, t, { status: 'Approved' })).status, 400);
});

check('PATCH invalid category → 400', async () => {
  const t = await login('student@test.edu.my');
  const c = await createAppointment(t);
  assert.equal((await api('PATCH', `/appointments/${c.id}`, t, { purpose_category: 'Fun' })).status, 400);
});

check('PATCH/DELETE Approved → 400', async () => {
  const t = await login('student@test.edu.my');
  for (const [m, body] of [['PATCH', { preferred_time: '09:00' }], ['DELETE']]) {
    const r = await api(m, '/appointments/apt_03', t, body);
    assert.equal(r.status, 400, m);
    assert.equal(r.body.message, 'Only Pending appointments can be changed');
  }
});

check('DELETE Pending → 200 then 404', async () => {
  const t = await login('student@test.edu.my');
  const c = await createAppointment(t);
  const r = await api('DELETE', `/appointments/${c.id}`, t);
  assert.equal(r.status, 200);
  assert.equal(r.body.message, 'Appointment deleted');
  assert.equal((await api('GET', `/appointments/${c.id}`, t)).status, 404);
});

// ---------- FR5: admin approve or reject ----------

check('admin approves Pending → 200', async () => {
  const s = await login('student@test.edu.my');
  const a = await login('admin@test.edu.my');
  const c = await createAppointment(s);
  const r = await api('PATCH', `/admin-appointments/${c.id}/process`, a, { decision: 'Approved' });
  assert.equal(r.status, 200);
  assert.equal(r.body.message, 'Appointment approved');
  assert.equal(r.body.appointment.status, 'Approved');
  assert.equal(r.body.appointment.processed_by, 'usr_03');
  assert.ok(r.body.appointment.processed_at);
});

check('process twice → 400', async () => {
  const s = await login('student@test.edu.my');
  const a = await login('admin@test.edu.my');
  const c = await createAppointment(s);
  await api('PATCH', `/admin-appointments/${c.id}/process`, a, { decision: 'Rejected' });
  const r = await api('PATCH', `/admin-appointments/${c.id}/process`, a, { decision: 'Approved' });
  assert.equal(r.status, 400);
  assert.equal(r.body.message, 'Only Pending appointments can be processed');
});

check('bad decision → 400; unknown id → 404', async () => {
  const a = await login('admin@test.edu.my');
  const bad = await api('PATCH', '/admin-appointments/apt_01/process', a, { decision: 'Maybe' });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.message, 'decision must be Approved or Rejected');
  const missing = await api('PATCH', '/admin-appointments/apt_nope/process', a, { decision: 'Approved' });
  assert.equal(missing.status, 404);
  assert.equal(missing.body.message, 'Appointment not found');
});

check('student cannot process → 403', async () => {
  const s = await login('student@test.edu.my');
  const r = await api('PATCH', '/admin-appointments/apt_01/process', s, { decision: 'Approved' });
  assert.equal(r.status, 403);
});

// ---------- FB-02: profile ----------

check('student /me includes student_no and faculty', async () => {
  const t = await login('student@test.edu.my');
  const { status, body } = await api('GET', '/auth/me', t);
  assert.equal(status, 200);
  assert.equal(body.user.id, 'usr_01');
  assert.equal(body.user.name, 'Hello Kitty');
  assert.equal(body.user.student_no, 'D20231000001');
  assert.equal(body.user.faculty, 'Fakulti Komputeran dan Meta-Teknologi');
  assert.equal(body.user.password_hash, undefined);
});

check('admin /me has null student_no and faculty', async () => {
  const a = await login('admin@test.edu.my');
  const { body } = await api('GET', '/auth/me', a);
  assert.equal(body.user.role, 'admin');
  assert.equal(body.user.student_no, null);
  assert.equal(body.user.faculty, null);
});

// Deletes every appointment this run created (any status), so checks never leave test data
// in the lists the client sees. Goes straight to the database because processed
// appointments cannot be deleted through the API.
const removeCreatedAppointments = async () => {
  if (createdIds.length === 0) return;
  require('dotenv').config({ quiet: true });
  const pool = require('./supabase/src/config/db.js');
  await pool.query('DELETE FROM appointments WHERE id = ANY($1)', [createdIds]);
  await pool.end();
};

const main = async () => {
  let failed = 0;
  for (const { name, fn } of checks) {
    try {
      await fn();
      console.log(`PASS ${name}`);
    } catch (error) {
      failed += 1;
      console.log(`FAIL ${name}: ${error.message}`);
    }
  }
  await removeCreatedAppointments();
  console.log(`\n${checks.length - failed}/${checks.length} passed`);
  process.exit(failed ? 1 : 0);
};

main();
