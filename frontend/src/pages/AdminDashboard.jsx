import { useEffect, useState } from 'react';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import AdminAppointmentRow from '../components/AdminAppointmentRow.jsx';
import AppointmentRowSkeleton from '../components/AppointmentRowSkeleton.jsx';
import ErrorBoundary from '../components/ErrorBoundary.jsx';
import {
  appointmentService,
  ADMIN_SORT_OPTIONS,
  FACULTY_OPTIONS,
} from '../services/appointmentService.js';

// Pending appointments, optionally one faculty only, in the order the admin picks
// (FB-04, filtered and sorted by the API); newest submission first by default (FB-01).
// Approve/reject: FR5.
function AdminDashboard() {
  const [appointments, setAppointments] = useState([]);
  const [sort, setSort] = useState('submitted_desc');
  const [faculty, setFaculty] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let ignore = false;

    const load = async () => {
      try {
        const data = await appointmentService.getAdminAppointments('Pending', sort, faculty);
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
  }, [sort, faculty]);

  // Show skeleton rows while the list reloads with the new order or faculty.
  const reloadWith = (setter) => (event) => {
    setLoading(true);
    setError('');
    setter(event.target.value);
  };

  const handleProcess = async (id, decision) => {
    const verb = decision === 'Approved' ? 'Approve' : 'Reject';
    if (!window.confirm(`${verb} this appointment?`)) return;
    setActionError('');
    setBusyId(id);
    try {
      await appointmentService.processAppointment(id, decision);
      // The list shows Pending only, so a processed appointment leaves it.
      setAppointments((prev) => prev.filter((appointment) => appointment.id !== id));
    } catch (err) {
      setActionError(err.response?.data?.message || 'Unable to process the appointment.');
    } finally {
      setBusyId(null);
    }
  };

  const selectClasses =
    'rounded-md border border-gray-300 bg-white px-3 py-2 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600 disabled:opacity-60';

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-gray-900">Pending appointments</h1>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-gray-700">
              Faculty
              <select
                value={faculty}
                onChange={reloadWith(setFaculty)}
                disabled={loading}
                className={selectClasses}
              >
                <option value="">All faculties</option>
                {FACULTY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              Sort by
              <select
                value={sort}
                onChange={reloadWith(setSort)}
                disabled={loading}
                className={selectClasses}
              >
                {ADMIN_SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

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

        {actionError && (
          <p className="mb-4 rounded-md bg-red-50 px-4 py-3 text-red-700">{actionError}</p>
        )}

        {!loading && !error && appointments.length === 0 && (
          <div className="rounded-lg border border-dashed border-gray-300 bg-white p-8 text-center text-gray-500">
            {faculty
              ? 'There are no Pending appointments from this faculty.'
              : 'There are no Pending appointments.'}
          </div>
        )}

        {!loading && !error && appointments.length > 0 && (
          <ul className="divide-y divide-gray-200 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
            {appointments.map((appointment) => (
              <li key={appointment.id}>
                <ErrorBoundary>
                  <AdminAppointmentRow
                    appointment={appointment}
                    onApprove={(id) => handleProcess(id, 'Approved')}
                    onReject={(id) => handleProcess(id, 'Rejected')}
                    busy={busyId === appointment.id}
                  />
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
