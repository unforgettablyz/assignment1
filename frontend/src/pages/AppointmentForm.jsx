import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import { appointmentService, PURPOSE_CATEGORIES } from '../services/appointmentService.js';
import { todayLocalIso } from '../utils/format.js';

const PROCESSED_MESSAGE = 'This appointment has been processed and can no longer be changed.';

// FR2 add (/appointments/new) and FR4 edit (/appointments/:id/edit, Pending only).
// Keyed by route so moving between add and edit (or two edits) starts with fresh state.
function AppointmentForm() {
  const { id } = useParams();
  return <AppointmentFormContent key={id || 'new'} id={id} />;
}

function AppointmentFormContent({ id }) {
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState({
    preferred_date: '',
    preferred_time: '',
    purpose_category: '',
  });
  const [status, setStatus] = useState('Pending');
  // The date the appointment had when loaded (edit mode); it may already be in the past.
  const [originalDate, setOriginalDate] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEdit) return undefined;
    let ignore = false;

    const load = async () => {
      try {
        const { appointment } = await appointmentService.getAppointmentById(id);
        if (!ignore) {
          setForm({
            preferred_date: appointment.preferred_date,
            preferred_time: appointment.preferred_time,
            purpose_category: appointment.purpose_category,
          });
          setStatus(appointment.status);
          setOriginalDate(appointment.preferred_date);
        }
      } catch (err) {
        if (!ignore) {
          setLoadError(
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
  }, [id, isEdit]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (isEdit) {
        await appointmentService.updateAppointment(id, form);
        navigate(`/appointments/${id}`);
      } else {
        await appointmentService.createAppointment(form);
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save the appointment.');
      setSaving(false);
    }
  };

  // No past dates, except that an edit may keep an appointment's existing past date.
  const today = todayLocalIso();
  const minDate = originalDate && originalDate < today ? originalDate : today;

  const backLink = isEdit ? `/appointments/${id}` : '/';
  const backLabel = isEdit ? '← Back to appointment' : '← Back to my appointments';
  const inputClasses =
    'mb-4 w-full rounded-md border border-gray-300 px-3 py-2 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600';

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header />
      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-8">
        <Link to={backLink} className="mb-4 inline-block text-sm text-teal-700 hover:underline">
          {backLabel}
        </Link>

        {loading && (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-teal-700" />
          </div>
        )}

        {!loading && loadError && (
          <p className="rounded-md bg-red-50 px-4 py-3 text-red-700">{loadError}</p>
        )}

        {!loading && !loadError && status !== 'Pending' && (
          <p className="rounded-md bg-gray-100 px-4 py-3 text-gray-700">{PROCESSED_MESSAGE}</p>
        )}

        {!loading && !loadError && status === 'Pending' && (
          <form
            onSubmit={handleSubmit}
            className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm"
          >
            <h1 className="mb-6 text-2xl font-semibold text-gray-900">
              {isEdit ? 'Edit appointment' : 'Request appointment'}
            </h1>

            {error && (
              <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
            )}

            <label htmlFor="preferred_date" className="mb-1 block text-sm font-medium text-gray-700">
              Preferred date
            </label>
            <input
              id="preferred_date"
              name="preferred_date"
              type="date"
              required
              min={minDate}
              value={form.preferred_date}
              onChange={handleChange}
              className={inputClasses}
            />

            <label htmlFor="preferred_time" className="mb-1 block text-sm font-medium text-gray-700">
              Preferred time
            </label>
            <input
              id="preferred_time"
              name="preferred_time"
              type="time"
              required
              value={form.preferred_time}
              onChange={handleChange}
              className={inputClasses}
            />

            <label htmlFor="purpose_category" className="mb-1 block text-sm font-medium text-gray-700">
              Purpose category
            </label>
            <select
              id="purpose_category"
              name="purpose_category"
              required
              value={form.purpose_category}
              onChange={handleChange}
              className={`${inputClasses} bg-white`}
            >
              <option value="" disabled>
                Select a category
              </option>
              {PURPOSE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={saving}
              className="mt-2 w-full rounded-md bg-teal-700 px-4 py-2 font-medium text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Submit request'}
            </button>
          </form>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default AppointmentForm;
