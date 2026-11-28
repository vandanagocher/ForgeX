import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './layouts/AppLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import RepositoriesPage from './pages/RepositoriesPage';
import CodeReviewPage from './pages/CodeReviewPage';
import PullRequestsPage from './pages/PullRequestsPage';
import BuildDiagnosisPage from './pages/BuildDiagnosisPage';
import TestGenerationPage from './pages/TestGenerationPage';
import IncidentAssistantPage from './pages/IncidentAssistantPage';
import ActivityLogsPage from './pages/ActivityLogsPage';
import SettingsPage from './pages/SettingsPage';

function ProtectedPage({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: {
              background: '#131720',
              color: '#f1f5f9',
              border: '1px solid #1e2535',
              fontSize: '13px',
            },
          }}
        />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dashboard" element={<ProtectedPage><DashboardPage /></ProtectedPage>} />
          <Route path="/repositories" element={<ProtectedPage><RepositoriesPage /></ProtectedPage>} />
          <Route path="/code-review" element={<ProtectedPage><CodeReviewPage /></ProtectedPage>} />
          <Route path="/pull-requests" element={<ProtectedPage><PullRequestsPage /></ProtectedPage>} />
          <Route path="/build-diagnosis" element={<ProtectedPage><BuildDiagnosisPage /></ProtectedPage>} />
          <Route path="/test-generation" element={<ProtectedPage><TestGenerationPage /></ProtectedPage>} />
          <Route path="/incident-assistant" element={<ProtectedPage><IncidentAssistantPage /></ProtectedPage>} />
          <Route path="/activity" element={<ProtectedPage><ActivityLogsPage /></ProtectedPage>} />
          <Route path="/settings" element={<ProtectedPage><SettingsPage /></ProtectedPage>} />
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
