import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider } from '@/shared/lib/AppContext';
import { AuthProvider, useAuth } from '@/features/auth/AuthContext';
import { LandingPage } from '@/features/landing/LandingPage';
import { AuthPage } from '@/features/auth/AuthPages';
import { TreeBuilderPage } from '@/features/tree/TreeBuilderPage';
import { AdminDashboardPage } from '@/features/admin/AdminDashboardPage';

function AuthLoadingScreen() {
  return (
    <div className="min-h-screen bg-archival-mesh flex items-center justify-center">
      <div className="glass-panel rounded-2xl px-6 py-4 text-sm font-bold text-[var(--accent-emerald)]">
        Shajara yuklanmoqda...
      </div>
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactElement }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <AuthLoadingScreen />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function RequireAdmin({ children }: { children: React.ReactElement }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <AuthLoadingScreen />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== 'admin') return <Navigate to="/builder" replace />;
  return children;
}

export function App() {
  return (
    <AppProvider>
      <AuthProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route
              path="/builder"
              element={
                <RequireAuth>
                  <TreeBuilderPage />
                </RequireAuth>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminDashboardPage />
                </RequireAdmin>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </AppProvider>
  );
}
export default App;
