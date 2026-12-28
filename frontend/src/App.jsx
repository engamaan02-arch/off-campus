import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { PlaneTransitionProvider } from './components/PlaneTransition';
import LandingPage from './pages/LandingPage';
import AuthPage from './pages/AuthPage';
import OnboardingWizard from './pages/OnboardingWizard';
import StudentDashboard from './pages/StudentDashboard';
import EventManagerDashboard from './pages/EventManagerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import PartnerApplyPage from './pages/PartnerApplyPage';
import LegalPage from './pages/LegalPage';
import NotFoundPage from './pages/NotFoundPage';

function FullScreenLoader() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: 'var(--bg-base)' }}>
      <div style={{ textAlign: 'center' }} className="anim-enter">
        <div className="brand-logo" style={{ width: 52, height: 52, borderRadius: 16, margin: '0 auto 14px' }}>
          <span className="brand-logo-dots" />
        </div>
        <div className="font-display" style={{ fontSize: 19, color: 'var(--text-primary)' }}>Campus Connect</div>
        <div className="muted" style={{ fontSize: 13.5, marginTop: 4 }}>Opening your digital campus…</div>
      </div>
    </div>
  );
}

function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (!user) return <Navigate to="/auth" replace />;
  if (roles && !roles.includes(user.role)) {
    if (user.role === 'admin') return <Navigate to="/admin" replace />;
    if (user.role === 'event_manager') return <Navigate to="/organizer" replace />;
    return <Navigate to={user.onboarding_completed ? '/student' : '/onboarding'} replace />;
  }
  return children;
}

export default function App() {
  return (
    <PlaneTransitionProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/partner" element={<PartnerApplyPage />} />
        <Route path="/privacy" element={<LegalPage type="privacy" />} />
        <Route path="/terms" element={<LegalPage type="terms" />} />
        <Route path="/safety" element={<LegalPage type="safety" />} />
        <Route
          path="/onboarding"
          element={
            <ProtectedRoute roles={['student', 'admin']}>
              <OnboardingWizard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student"
          element={
            <ProtectedRoute roles={['student', 'admin']}>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/organizer"
          element={
            <ProtectedRoute>
              <EventManagerDashboard />
            </ProtectedRoute>
          }
        />
        <Route path="/manager" element={<Navigate to="/organizer" replace />} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </PlaneTransitionProvider>
  );
}
