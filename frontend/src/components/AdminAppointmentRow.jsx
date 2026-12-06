import StatusBadge from './StatusBadge.jsx';
import { formatDate, formatDateTime } from '../utils/format.js';

// FB-01 list row for the admin, with the student's ID and faculty (FB-03).
// Approve/reject buttons (FR5) show when handlers are given.
function AdminAppointmentRow({ appointment, onApprove, onReject, busy }) {
  return (
    <div className="px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-gray-900">
          {appointment.student_name}
          {appointment.student_no && (
            <span className="font-normal text-gray-500"> · {appointment.student_no}</span>
          )}
        </p>
        <StatusBadge status={appointment.status} />
      </div>
      {appointment.faculty && (
        <p className="text-sm text-gray-600">{appointment.faculty}</p>
      )}
      <p className="mt-1 text-gray-700">
        <span className="font-medium text-teal-700">{appointment.purpose_category}</span>
        {' · '}
        {formatDate(appointment.preferred_date)}, {appointment.preferred_time}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-500">Submitted {formatDateTime(appointment.created_at)}</p>
        {(onApprove || onReject) && (
          <div className="flex gap-2">
            {onApprove && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onApprove(appointment.id)}
                className="rounded-md bg-teal-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Approve
              </button>
            )}
            {onReject && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onReject(appointment.id)}
                className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Reject
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminAppointmentRow;
