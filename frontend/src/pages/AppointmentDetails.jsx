import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { appointmentService } from '../services/appointmentService.js';
import { formatDate, formatDateTime } from '../utils/format.js';

const PROCESSED_MESSAGE = 'This appointment has been processed and can no longer be changed.';

function DetailRow({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-right font-medium text-gray-900">{children}</dd>
    </div>
  );
}

// FR3: one appointment, with Edit and Delete while it is Pending. Read-only once processed.
function AppointmentDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [appointment, setAppointment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let ignore = false;

    const load = async () => {
      try {
        const data = await appointmentService.getAppointmentById(id);
        if (!ignore) setAppointment(data.appointment);
      } catch (err) {
        if (!ignore) {
          setError(
            err.response?.status === 404
              ? 'Appointment not found'
              : err.response?.data?.message || 'Unable to load the appointment.'
          );
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    load();
    return () => {
      ignore = true;
    };
  }, [id]);

  const handleDelete = async () => {
    if (!window.confirm('Delete this appointment?')) return;
    setDeleteError('');
    setDeleting(true);
    try {
      await appointmentService.deleteAppointment(id);
      navigate('/');
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Unable to delete the appointment.');
      setDeleting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header />
      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-8">
        <Link to="/" className="mb-4 inline-block text-sm text-teal-700 hover:underline">
          ← Back to my appointments
        </Link>

        {loading && (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-teal-700" />
          </div>
        )}

        {!loading && error && (
          <p className="rounded-md bg-red-50 px-4 py-3 text-red-700">{error}</p>
        )}

        {!loading && !error && appointment && (
          <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h1 className="text-2xl font-semibold text-gray-900">Appointment</h1>
              <StatusBadge status={appointment.status} />
            </div>

            <dl className="divide-y divide-gray-100">
              <DetailRow label="Purpose">{appointment.purpose_category}</DetailRow>
              <DetailRow label="Preferred date">{formatDate(appointment.preferred_date)}</DetailRow>
              <DetailRow label="Preferred time">{appointment.preferred_time}</DetailRow>
              <DetailRow label="Submitted">{formatDateTime(appointment.created_at)}</DetailRow>
              {appointment.processed_at && (
                <DetailRow label="Processed">{formatDateTime(appointment.processed_at)}</DetailRow>
              )}
            </dl>

            {deleteError && (
              <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{deleteError}</p>
            )}

            {appointment.status === 'Pending' ? (
              <div className="mt-6 flex gap-3">
                <Link
                  to={`/appointments/${appointment.id}/edit`}
                  className="flex-1 rounded-md bg-teal-700 px-4 py-2 text-center font-medium text-white hover:bg-teal-600"
                >
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex-1 rounded-md border border-red-300 px-4 py-2 font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {deleting ? 'Deleting…' : 'Delete'}
                </button>
              </div>
            ) : (
              <p className="mt-6 rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-600">
                {PROCESSED_MESSAGE}
              </p>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default AppointmentDetails;
