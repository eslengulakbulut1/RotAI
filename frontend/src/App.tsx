import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { DataProvider } from './context/DataContext';

// Layouts
import { MainLayout } from './layouts/MainLayout';
import { DashboardLayout } from './layouts/DashboardLayout';
import { AuthLayout } from './layouts/AuthLayout';

// Public & Auth Pages
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { JobsPage } from './pages/JobsPage';
import { JobDetailPage } from './pages/JobDetailPage';

// Seeker AI Pages
import { SeekerDashboard } from './pages/seeker/SeekerDashboard';
import { CvAnalysisPage } from './pages/seeker/CvAnalysisPage';
import { MatchAnalysisPage } from './pages/seeker/MatchAnalysisPage';
import { SeekerApplications } from './pages/seeker/SeekerApplications';
import { SeekerFavorites } from './pages/seeker/SeekerFavorites';
import { SeekerProfilePage } from './pages/seeker/SeekerProfilePage';
import { CVStudioPage } from './pages/seeker/CVStudioPage';

// Employer AI Pages
import { EmployerDashboard } from './pages/employer/EmployerDashboard';
import { EmployerJobsPage } from './pages/employer/EmployerJobsPage';
import { PostJobPage } from './pages/employer/PostJobPage';
import { EmployerProfilePage } from './pages/employer/EmployerProfilePage';
import { EmployerCandidateManagementPage } from './pages/employer/EmployerCandidateManagementPage';
import { EmployerApplicationsPage } from './pages/employer/EmployerApplicationsPage';
import { SeekerInterviewPage } from './pages/seeker/SeekerInterviewPage';
import { SeekerJobAgentPage } from './pages/seeker/SeekerJobAgentPage';
import { EmployerInterviewsPage } from './pages/employer/EmployerInterviewsPage';
import { EmployerNotificationsPage } from './pages/employer/EmployerNotificationsPage';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <DataProvider>
        <Router>
          <Routes>
            {/* Public Layout Routes */}
            <Route element={<MainLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/jobs" element={<JobsPage />} />
              <Route path="/jobs/:id" element={<JobDetailPage />} />
            </Route>

            {/* Auth Layout Routes */}
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>

            {/* Dashboard Layout Routes (Role-based & AI-centered) */}
            <Route element={<DashboardLayout />}>
              {/* Seeker Routes */}
              <Route path="/seeker/dashboard" element={<SeekerDashboard />} />
              <Route path="/seeker/cv-analysis" element={<CvAnalysisPage />} />
              <Route path="/seeker/cv-studio" element={<CVStudioPage />} />
              <Route path="/seeker/cv-studio/:id" element={<CVStudioPage />} />
              <Route path="/seeker/match-analysis" element={<MatchAnalysisPage />} />
              <Route path="/seeker/applications" element={<SeekerApplications />} />
              <Route path="/seeker/interviews/:id" element={<SeekerInterviewPage />} />
              <Route path="/seeker/agent" element={<SeekerJobAgentPage />} />
              <Route path="/seeker/job-agent" element={<SeekerJobAgentPage />} />
              <Route path="/seeker/favorites" element={<SeekerFavorites />} />
              <Route path="/seeker/profile" element={<SeekerProfilePage />} />

              {/* Employer Routes */}
              <Route path="/employer/dashboard" element={<EmployerDashboard />} />
              <Route path="/employer/jobs" element={<EmployerJobsPage />} />
              <Route path="/employer/jobs/new" element={<PostJobPage />} />
              <Route path="/employer/jobs/:id/edit" element={<PostJobPage />} />
              <Route path="/employer/candidate-management" element={<EmployerCandidateManagementPage />} />
              <Route path="/employer/applications" element={<EmployerApplicationsPage />} />
              <Route path="/employer/interviews" element={<EmployerInterviewsPage />} />
              <Route path="/employer/notifications" element={<EmployerNotificationsPage />} />
              <Route path="/employer/jobs/:jobId/screening" element={<EmployerCandidateManagementPage />} />
              <Route path="/employer/screening" element={<Navigate to="/employer/candidate-management" replace />} />
              <Route path="/employer/ai-matching" element={<Navigate to="/employer/candidate-management" replace />} />
              <Route path="/employer/candidates" element={<Navigate to="/employer/candidate-management" replace />} />
              <Route path="/employer/profile" element={<EmployerProfilePage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </DataProvider>
    </AuthProvider>
  );
};

export default App;
