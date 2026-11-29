import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge.jsx';
import { formatDate, formatDateTime } from '../utils/format.js';

// FB-01: one row in the student's appointment list.
function AppointmentRow({ appointment }) {
  return (
    <div className="px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium text-gray-900">
          <span className="text-teal-700">{appointment.purpose_category}</span>
          {' · '}
          {formatDate(appointment.preferred_date)}, {appointment.preferred_time}
        </p>
        <StatusBadge status={appointment.status} />
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-gray-500">Submitted {formatDateTime(appointment.created_at)}</p>
        <Link
          to={`/appointments/${appointment.id}`}
          className="font-medium text-teal-700 hover:underline"
        >
          View ›
        </Link>
      </div>
    </div>
  );
}

export default AppointmentRow;
