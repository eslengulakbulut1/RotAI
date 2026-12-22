import React, { useEffect } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Navbar } from '../components/common/Navbar';
import { Sidebar } from '../components/common/Sidebar';
import { Footer } from '../components/common/Footer';
import { ToastContainer } from '../components/common/ToastContainer';
import { CardSkeleton } from '../components/common/LoadingSkeleton';
import { BrandBackdrop } from '../components/common/BrandBackdrop';

export const DashboardLayout: React.FC = () => {
  const { user, isAuthenticated, isAuthLoading, role } = useAuth();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);

  if (isAuthLoading) return <main role="status" aria-live="polite" className="grid min-h-screen place-items-center bg-slate-50 px-4"><div className="w-full max-w-md space-y-4"><p className="text-center text-sm font-medium text-slate-500">Paneliniz hazırlanıyor…</p><CardSkeleton /></div></main>;

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: `${location.pathname}${location.search}` }} replace />;
  }

  // Strict Role Protection
  if (role === 'seeker' && location.pathname.startsWith('/employer')) {
    return <Navigate to="/seeker/dashboard" replace />;
  }
  if (role === 'employer' && location.pathname.startsWith('/seeker')) {
    return <Navigate to="/employer/dashboard" replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[linear-gradient(180deg,#F8FAFF_0%,#FFFFFF_100%)] text-slate-900">
      <Navbar />
      <div className="flex w-full flex-1 items-stretch">
        <Sidebar />
        <main className="relative isolate min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 xl:px-10">
          <BrandBackdrop variant="subtle" />
          <div className="relative z-10 mx-auto w-full max-w-[1600px]">
            <Outlet />
          </div>
        </main>
      </div>
      <Footer />
      <ToastContainer />
    </div>
  );
};
