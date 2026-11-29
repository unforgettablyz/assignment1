import { useEffect, useState } from 'react';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import AdminAppointmentRow from '../components/AdminAppointmentRow.jsx';
import AppointmentRowSkeleton from '../components/AppointmentRowSkeleton.jsx';
import ErrorBoundary from '../components/ErrorBoundary.jsx';
import { appointmentService } from '../services/appointmentService.js';

// Pending appointments, newest submission first (FB-01). Approve/reject: FR5.
function AdminDashboard() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;

    const load = async () => {
      try {
        const data = await appointmentService.getAdminAppointments('Pending');
        if (!ignore) setAppointments(data.appointments);
      } catch (err) {
        if (!ignore) setError(err.response?.data?.message || 'Unable to load appointments.');
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    load();
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <h1 className="mb-6 text-2xl font-semibold text-gray-900">Pending appointments</h1>

        {loading && (
          <ul className="divide-y divide-gray-200 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
            <li><AppointmentRowSkeleton /></li>
            <li><AppointmentRowSkeleton /></li>
            <li><AppointmentRowSkeleton /></li>
          </ul>
        )}

        {!loading && error && (
          <p className="rounded-md bg-red-50 px-4 py-3 text-red-700">{error}</p>
        )}

        {!loading && !error && appointments.length === 0 && (
          <div className="rounded-lg border border-dashed border-gray-300 bg-white p-8 text-center text-gray-500">
            There are no Pending appointments.
          </div>
        )}

        {!loading && !error && appointments.length > 0 && (
          <ul className="divide-y divide-gray-200 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
            {appointments.map((appointment) => (
              <li key={appointment.id}>
                <ErrorBoundary>
                  <AdminAppointmentRow appointment={appointment} />
                </ErrorBoundary>
              </li>
            ))}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default AdminDashboard;
