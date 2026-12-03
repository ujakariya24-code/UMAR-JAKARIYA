import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';
import { AdminTripEditorPage } from './pages/AdminTripEditorPage.tsx';
import { AdminPreviewPage } from './pages/AdminPreviewPage.tsx';
import { PublicItineraryPage } from './pages/PublicItineraryPage.tsx';

function ProtectedAdminRoute({ children }: { children: React.ReactNode }) {
  const { adminProfile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-[#FBD0DC] border-t-[#E31E52] rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-[#606770]">
            Memverifikasi sesi administrator...
          </p>
        </div>
      </div>
    );
  }

  if (!adminProfile) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function RootRedirect() {
  const { adminProfile, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center p-6">
        <div className="w-8 h-8 border-2 border-[#FBD0DC] border-t-[#E31E52] rounded-full animate-spin" />
      </div>
    );
  }
  return <Navigate to={adminProfile ? '/admin' : '/login'} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public Customer Itinerary Routes (No Login Required) */}
          <Route path="/j/:slug" element={<PublicItineraryPage />} />
          <Route path="/itinerary/:slug" element={<PublicItineraryPage />} />

          {/* Admin Authentication */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected Admin Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedAdminRoute>
                <AdminDashboardPage />
              </ProtectedAdminRoute>
            }
          />
          <Route
            path="/admin/trips/:id"
            element={
              <ProtectedAdminRoute>
                <AdminTripEditorPage />
              </ProtectedAdminRoute>
            }
          />
          <Route
            path="/admin/preview/:id"
            element={
              <ProtectedAdminRoute>
                <AdminPreviewPage />
              </ProtectedAdminRoute>
            }
          />

          {/* Root & Catch-all */}
          <Route path="/" element={<RootRedirect />} />
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
