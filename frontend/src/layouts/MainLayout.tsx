import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Navbar } from '../components/common/Navbar';
import { Sidebar } from '../components/common/Sidebar';
import { Footer } from '../components/common/Footer';
import { ToastContainer } from '../components/common/ToastContainer';
import { BrandBackdrop } from '../components/common/BrandBackdrop';

export const MainLayout: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  const showSidebar = Boolean(isAuthenticated && user && location.pathname.startsWith('/jobs'));

  return (
    <div className="min-h-screen flex flex-col bg-[linear-gradient(180deg,#F8FAFF_0%,#FFFFFF_100%)] text-slate-900">
      <Navbar />
      {showSidebar ? (
        <div className="flex w-full flex-1 items-stretch">
          <Sidebar />
          <main className="relative isolate min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 xl:px-10">
            <BrandBackdrop variant="subtle" />
            <div className="relative z-10 mx-auto w-full max-w-[1600px]">
              <Outlet />
            </div>
          </main>
        </div>
      ) : (
        <main className="flex-1">
          <Outlet />
        </main>
      )}
      <Footer />
      <ToastContainer />
    </div>
  );
};
