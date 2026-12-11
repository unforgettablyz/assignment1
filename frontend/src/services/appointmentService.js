import { axiosInstance } from '../api/axiosInstance.js';

// Must match PURPOSE_CATEGORIES in backend appointmentController.js
export const PURPOSE_CATEGORIES = ['Academic', 'Career', 'Personal', 'Other'];

// FB-04 admin sort options. Must match ADMIN_SORTS in backend appointmentController.js
export const ADMIN_SORT_OPTIONS = [
  { value: 'submitted_desc', label: 'Submitted — newest first' },
  { value: 'submitted_asc', label: 'Submitted — oldest first' },
  { value: 'preferred_date', label: 'Appointment date — soonest first' },
  { value: 'student_no', label: 'Student ID (A–Z)' },
];

// FB-04 admin faculty filter: value is the full name stored in users.faculty.
// Must match UPSI_FACULTIES in backend appointmentController.js
export const FACULTY_OPTIONS = [
  { value: 'Fakulti Bahasa dan Komunikasi', label: 'FBK — Bahasa dan Komunikasi' },
  { value: 'Fakulti Komputeran dan Meta-Teknologi', label: 'FKMT — Komputeran dan Meta-Teknologi' },
  { value: 'Fakulti Muzik dan Seni Persembahan', label: 'FMSP — Muzik dan Seni Persembahan' },
  { value: 'Fakulti Pembangunan Manusia', label: 'FPM — Pembangunan Manusia' },
  { value: 'Fakulti Pengurusan dan Ekonomi', label: 'FPE — Pengurusan dan Ekonomi' },
  { value: 'Fakulti Sains dan Matematik', label: 'FSM — Sains dan Matematik' },
  { value: 'Fakulti Sains Kemanusiaan', label: 'FSK — Sains Kemanusiaan' },
  { value: 'Fakulti Sains Sukan dan Kejurulatihan', label: 'FSSKJ — Sains Sukan dan Kejurulatihan' },
  {
    value: 'Fakulti Seni, Kelestarian dan Industri Kreatif',
    label: 'FSKIK — Seni, Kelestarian dan Industri Kreatif',
  },
];

export const appointmentService = {
  getMyAppointments: async () => {
    const res = await axiosInstance.get('/appointments');
    return res.data;
  },
  createAppointment: async (data) => {
    const res = await axiosInstance.post('/appointments', data);
    return res.data;
  },
  getAppointmentById: async (id) => {
    const res = await axiosInstance.get(`/appointments/${id}`);
    return res.data;
  },
  updateAppointment: async (id, data) => {
    const res = await axiosInstance.patch(`/appointments/${id}`, data);
    return res.data;
  },
  deleteAppointment: async (id) => {
    const res = await axiosInstance.delete(`/appointments/${id}`);
    return res.data;
  },
  processAppointment: async (id, decision) => {
    const res = await axiosInstance.patch(`/admin-appointments/${id}/process`, { decision });
    return res.data;
  },
  getAdminAppointments: async (status, sort, faculty) => {
    const params = {};
    if (status) params.status = status;
    if (sort) params.sort = sort;
    if (faculty) params.faculty = faculty;
    const res = await axiosInstance.get('/admin-appointments', { params });
    return res.data;
  },
};
