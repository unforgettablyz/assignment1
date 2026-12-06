const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 'YYYY-MM-DD' → '5 Dec 2026'. Built from the string's parts, because new Date('YYYY-MM-DD')
// is read as UTC and could show the wrong day.
export const formatDate = (isoDate) => {
  if (!isoDate) return '';
  const [year, month, day] = isoDate.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
};

// ISO timestamp → '30 Nov 2026, 14:02' in the viewer's local time. '' for null.
export const formatDateTime = (iso) => {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

// Today's date in the browser's local time as 'YYYY-MM-DD' (for <input type="date"> min).
// Not toISOString(), which is UTC and gives yesterday's date in Malaysia before 08:00.
export const todayLocalIso = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
};
