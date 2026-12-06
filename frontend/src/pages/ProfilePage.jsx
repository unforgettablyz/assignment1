import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header.jsx';
import Footer from '../components/Footer.jsx';
import { authService } from '../services/authService.js';

function ProfileField({ label, value }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-right font-medium text-gray-900">{value || '—'}</dd>
    </div>
  );
}

// FB-02: the logged-in student's own profile. Read-only; accounts are seeded.
function ProfilePage() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;

    const load = async () => {
      try {
        const data = await authService.getMe();
        if (!ignore) setUser(data.user);
      } catch (err) {
        if (!ignore) setError(err.response?.data?.message || 'Unable to load your profile.');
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
      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-8">
        <Link to="/" className="mb-4 inline-block text-sm text-teal-700 hover:underline">
          ← Back to my appointments
        </Link>
        <h1 className="mb-6 text-2xl font-semibold text-gray-900">My profile</h1>

        {loading && (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-teal-700" />
          </div>
        )}

        {!loading && error && (
          <p className="rounded-md bg-red-50 px-4 py-3 text-red-700">{error}</p>
        )}

        {!loading && !error && user && (
          <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-xl font-semibold text-teal-700">{user.name}</h2>
            <dl className="divide-y divide-gray-100">
              <ProfileField label="Student ID" value={user.student_no} />
              <ProfileField label="Faculty" value={user.faculty} />
              <ProfileField label="Email" value={user.email} />
            </dl>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default ProfilePage;
