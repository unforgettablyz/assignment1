import { axiosInstance } from '../api/axiosInstance.js';

// Must match PURPOSE_CATEGORIES in backend appointmentController.js
export const PURPOSE_CATEGORIES = ['Academic', 'Career', 'Personal', 'Other'];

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
  getAdminAppointments: async (status) => {
    const res = await axiosInstance.get('/admin-appointments', {
      params: status ? { status } : {},
    });
    return res.data;
  },
};
