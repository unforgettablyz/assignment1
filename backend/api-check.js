// API checks for the running backend. Usage: start the server (npm start), then npm test.
// Uses only Node built-ins (fetch, assert). Creates its own appointments, so it can run repeatedly.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const BASE_URL = 'http://localhost:8000/api';
const PASSWORD = 'Password123';

// The Malaysia date n days from today as YYYY-MM-DD (the server's "today" for the past-date rule).
const daysFromToday = (n) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' })
    .format(new Date(Date.now() + n * 24 * 60 * 60 * 1000));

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
    preferred_date: daysFromToday(10),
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
  const first = await createAppointment(t, { preferred_date: daysFromToday(30) });
  const second = await createAppointment(t, { preferred_date: daysFromToday(1) });
  const { status, body } = await api('GET', '/appointments', t);
  assert.equal(status, 200);
  assert.equal(body.appointments[0].id, second.id);
  assert.equal(body.appointments[1].id, first.id);
});

check('admin list is newest submission first', async () => {
  const s = await login('student2@test.edu.my');
  const a = await login('admin@test.edu.my');
  const created = await createAppointment(s, { preferred_date: daysFromToday(2) });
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

// ---------- FB-03, FB-04: admin details and sort ----------

const adminList = async (sort) => {
  const a = await login('admin@test.edu.my');
  const q = sort === undefined ? '' : `&sort=${encodeURIComponent(sort)}`;
  const r = await api('GET', `/admin-appointments?status=Pending${q}`, a);
  assert.equal(r.status, 200, `sort=${sort}`);
  return r.body.appointments;
};

// ok(prev, next) must be true for every consecutive pair
const assertOrdered = (rows, ok, label) => {
  for (let i = 1; i < rows.length; i += 1) {
    assert.ok(ok(rows[i - 1], rows[i]), `${label}: ${rows[i - 1].id} before ${rows[i].id}`);
  }
};

const newer = (p, n) => new Date(p.created_at) >= new Date(n.created_at);

// Asserts rows are grouped by key in groupOrder, newest submission first within each group.
const assertGrouped = (rows, key, groupOrder, label) => {
  const seen = [];
  for (const row of rows) {
    if (seen[seen.length - 1] !== row[key]) seen.push(row[key]);
  }
  assert.deepEqual(seen, groupOrder, `${label}: groups contiguous and in order`);
  assertOrdered(rows, (p, n) => p[key] !== n[key] || newer(p, n), `${label} tie-break`);
};

check('admin rows include student_name, student_no, faculty', async () => {
  const row = (await adminList()).find((r) => r.id === 'apt_06');
  assert.ok(row, 'apt_06 in Pending list');
  assert.equal(row.student_name, 'Kuromi');
  assert.equal(row.student_no, 'D20221000004');
  assert.equal(row.faculty, 'Fakulti Muzik dan Seni Persembahan');
});

check('default and submitted_desc are newest first', async () => {
  assertOrdered(await adminList(), newer, 'default');
  assertOrdered(await adminList('submitted_desc'), newer, 'submitted_desc');
});

check('empty sort → default order', async () => {
  const ids = (rows) => rows.map((r) => r.id);
  assert.deepEqual(ids(await adminList('')), ids(await adminList('submitted_desc')));
});

check('submitted_asc is oldest first', async () => {
  assertOrdered(await adminList('submitted_asc'), (p, n) => newer(n, p), 'submitted_asc');
});

check('preferred_date is soonest first', async () => {
  const rows = await adminList('preferred_date');
  assertOrdered(rows, (p, n) => {
    const a = `${p.preferred_date} ${p.preferred_time}`;
    const b = `${n.preferred_date} ${n.preferred_time}`;
    return a < b || (a === b && newer(p, n));
  }, 'preferred_date');
});

check('sort=student_no groups by student, newest first within', async () => {
  const rows = await adminList('student_no');
  const order = [...new Set(rows.map((r) => r.student_no))].sort();
  assertGrouped(rows, 'student_no', order, 'student_no');
  const kuromi = rows.map((r) => r.id).filter((id) => id === 'apt_06' || id === 'apt_12');
  const at = rows.findIndex((r) => r.id === 'apt_06');
  assert.deepEqual(kuromi, ['apt_06', 'apt_12']);
  assert.equal(rows[at + 1].id, 'apt_12', 'Kuromi rows adjacent');
});

check('unknown sort → 400 (faculty is a filter, not a sort)', async () => {
  const a = await login('admin@test.edu.my');
  for (const sort of ['name', 'faculty']) {
    const r = await api('GET', `/admin-appointments?status=Pending&sort=${sort}`, a);
    assert.equal(r.status, 400, `sort=${sort}`);
    assert.equal(
      r.body.message,
      'sort must be one of: submitted_desc, submitted_asc, preferred_date, student_no'
    );
  }
});

// ---------- FB-04: filter by faculty ----------

const FMSP = 'Fakulti Muzik dan Seni Persembahan';

const adminFacultyList = async (faculty, sort) => {
  const a = await login('admin@test.edu.my');
  const s = sort ? `&sort=${sort}` : '';
  const r = await api(
    'GET',
    `/admin-appointments?status=Pending&faculty=${encodeURIComponent(faculty)}${s}`,
    a
  );
  assert.equal(r.status, 200, `faculty=${faculty}`);
  return r.body.appointments;
};

check('faculty filter shows only that faculty', async () => {
  const rows = await adminFacultyList(FMSP);
  assert.ok(rows.some((r) => r.id === 'apt_06'), 'Kuromi apt_06 included');
  assert.ok(rows.every((r) => r.faculty === FMSP), 'every row is FMSP');
  assert.ok((await adminList()).some((r) => r.faculty !== FMSP), 'unfiltered list has others');
});

check('faculty filter keeps the chosen sort', async () => {
  const rows = await adminFacultyList(FMSP, 'submitted_asc');
  assert.ok(rows.length >= 2, 'Kuromi has two Pending seed rows');
  assertOrdered(rows, (p, n) => newer(n, p), 'faculty + submitted_asc');
});

check('UPSI faculty with no appointments → empty list', async () => {
  assert.deepEqual(await adminFacultyList('Fakulti Sains Kemanusiaan'), []);
});

check('empty faculty → all faculties', async () => {
  const ids = (rows) => rows.map((r) => r.id);
  assert.deepEqual(ids(await adminFacultyList('')), ids(await adminList()));
});

check('unknown faculty → 400', async () => {
  const a = await login('admin@test.edu.my');
  const r = await api('GET', '/admin-appointments?status=Pending&faculty=FKMT', a);
  assert.equal(r.status, 400);
  assert.equal(r.body.message, 'faculty must be one of the UPSI faculties');
});

check('student cannot list admin appointments with faculty → 403', async () => {
  const s = await login('student@test.edu.my');
  const r = await api('GET', `/admin-appointments?faculty=${encodeURIComponent(FMSP)}`, s);
  assert.equal(r.status, 403);
});

// ---------- v0.3: past-date rule ----------

const PAST_DATE = 'preferred_date cannot be in the past';

// Inserts a Pending appointment dated yesterday (Malaysia) straight into the database, because
// the API refuses it. Not CURRENT_DATE: the database runs in UTC, which is a day behind
// Malaysia between midnight and 08:00.
const insertPastPending = async () => {
  const id = `apt_${crypto.randomUUID()}`;
  await getPool().query(
    `INSERT INTO appointments (id, student_id, preferred_date, preferred_time, purpose_category)
     VALUES ($1, 'usr_01', $2, '10:00', 'Academic')`,
    [id, daysFromToday(-1)]
  );
  createdIds.push(id);
  return id;
};

check('create with yesterday → 400', async () => {
  const t = await login('student@test.edu.my');
  const r = await api('POST', '/appointments', t, {
    preferred_date: daysFromToday(-1),
    preferred_time: '10:00',
    purpose_category: 'Academic',
  });
  if (r.status === 201) createdIds.push(r.body.appointment.id);
  assert.equal(r.status, 400);
  assert.equal(r.body.message, PAST_DATE);
});

check('create with today → 201', async () => {
  const t = await login('student@test.edu.my');
  const c = await createAppointment(t, { preferred_date: daysFromToday(0) });
  assert.equal(c.preferred_date, daysFromToday(0));
});

check('PATCH future appointment to yesterday → 400', async () => {
  const t = await login('student@test.edu.my');
  const c = await createAppointment(t);
  const r = await api('PATCH', `/appointments/${c.id}`, t, { preferred_date: daysFromToday(-1) });
  assert.equal(r.status, 400);
  assert.equal(r.body.message, PAST_DATE);
});

check('PATCH past-dated Pending keeping its date → 200', async () => {
  const t = await login('student@test.edu.my');
  const id = await insertPastPending();
  const { body } = await api('GET', `/appointments/${id}`, t);
  const r = await api('PATCH', `/appointments/${id}`, t, {
    preferred_date: body.appointment.preferred_date,
    preferred_time: '15:00',
    purpose_category: 'Career',
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.appointment.preferred_time, '15:00');
});

check('PATCH past-dated Pending to another past date → 400', async () => {
  const t = await login('student@test.edu.my');
  const id = await insertPastPending();
  const r = await api('PATCH', `/appointments/${id}`, t, { preferred_date: daysFromToday(-2) });
  assert.equal(r.status, 400);
  assert.equal(r.body.message, PAST_DATE);
});

// Direct database access, opened only when a check or the cleanup needs it.
let pool;
const getPool = () => {
  if (!pool) {
    require('dotenv').config({ quiet: true });
    pool = require('./supabase/src/config/db.js');
  }
  return pool;
};

// Deletes every appointment this run created (any status), so checks never leave test data
// in the lists the client sees. Goes straight to the database because processed
// appointments cannot be deleted through the API.
const removeCreatedAppointments = async () => {
  if (createdIds.length > 0) {
    await getPool().query('DELETE FROM appointments WHERE id = ANY($1)', [createdIds]);
  }
  if (pool) await pool.end();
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
