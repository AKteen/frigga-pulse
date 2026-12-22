import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#131314] text-[#9AA0A6]">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1B1C1F] text-[#8AB4F8]">
          <Icon name="progress_activity" size={24} className="animate-spin" />
        </div>
        <p className="text-sm font-medium">Loading Pulse workspace...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
