import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Suspense, lazy, useEffect } from 'react';
import Navbar from './components/layout/Navbar';
import VerifyDocument from './pages/public/VerifyDocument';
import ConsultationPage from './pages/public/ConsultationPage';
import Home from './pages/public/Home';
import Login from './pages/public/Login';

import { useAuthStore } from './store/auth';
import { Toaster } from './components/ui/toaster';
import { FloatingAiWidget } from './components/ai/FloatingAiWidget';
import { CommandPalette } from './components/ui/command-palette';
import { DomTranslator } from './i18n/DomTranslator';

// Route-level code splitting keeps initial JS memory & load time lean
const PublicDoctors = lazy(() => import('./pages/public/PublicDoctors'));
const PublicDoctorProfile = lazy(() => import('./pages/public/PublicDoctorProfile'));
const MyAppointments = lazy(() => import('./pages/public/MyAppointments'));

const PatientLayout = lazy(() => import('./components/layout/PatientLayout'));
const PatientDashboard = lazy(() => import('./pages/patient/Dashboard'));
const Appointments = lazy(() => import('./pages/patient/Appointments'));
const AppointmentDetails = lazy(() => import('./pages/patient/AppointmentDetails'));
const MyRecords = lazy(() => import('./pages/patient/MyRecords'));
const Health = lazy(() => import('./pages/patient/Health'));
const AiAssistant = lazy(() => import('./pages/patient/AiAssistant'));
const Notifications = lazy(() => import('./pages/patient/Notifications'));
const Settings = lazy(() => import('./pages/patient/Settings'));

const ReceptionistLayout = lazy(() => import('./components/layout/ReceptionistLayout'));
const ReceptionistDashboard = lazy(() => import('./pages/receptionist/Dashboard'));
const ReceptionistPatients = lazy(() => import('./pages/receptionist/Patients'));
const ReceptionistAppointments = lazy(() => import('./pages/receptionist/Appointments'));
const ReceptionistQueue = lazy(() => import('./pages/receptionist/Queue'));

const SharedProfile = lazy(() => import('./pages/shared/Profile'));

const DoctorLayout = lazy(() => import('./components/layout/DoctorLayout'));
const DoctorDashboard = lazy(() => import('./pages/doctor/Dashboard'));
const ScheduleHub = lazy(() => import('./pages/doctor/ScheduleHub'));
const ClinicalHub = lazy(() => import('./pages/doctor/ClinicalHub'));
const DoctorPatients = lazy(() => import('./pages/doctor/Patients'));
const DoctorPatientDetails = lazy(() => import('./pages/doctor/PatientDetails'));
const AiScribe = lazy(() => import('./pages/doctor/AiScribe'));
const DoctorSettings = lazy(() => import('./pages/doctor/Settings'));

const AdminLayout = lazy(() => import('./components/layout/AdminLayout'));
const AdminOverview = lazy(() => import('./pages/admin/Dashboard'));
const AdminAccounts = lazy(() => import('./pages/admin/Accounts'));
const AdminAppointments = lazy(() => import('./pages/admin/Appointments'));
const AdminPharmacyDesk = lazy(() => import('./pages/admin/PharmacyDesk'));
const AdminSettings = lazy(() => import('./pages/admin/Settings'));

const PageLoader = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-8 h-8 border-2 border-teal-400 border-t-transparent rounded-full animate-spin" />
  </div>
);

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, user, isCheckingAuth } = useAuthStore();
  const location = useLocation();

  if (isCheckingAuth) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (user && !allowedRoles.includes(user.role)) return <Navigate to={`/${user.role}`} replace />;

  return <>{children}</>;
};

function AppShell() {
  const location = useLocation();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register' || location.pathname.startsWith('/verify/') || location.pathname.startsWith('/consultation/');

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground selection:bg-accent selection:text-white">
      <Navbar />
      <DomTranslator />
      <Toaster />
      <CommandPalette />
      {!isAuthPage && <FloatingAiWidget />}
      <main className="flex-1 flex flex-col">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Navigate to="/login" replace />} />
            <Route path="/doctors" element={<PublicDoctors />} />
            <Route path="/doctors/:id" element={<PublicDoctorProfile />} />
            <Route path="/my-appointments" element={<MyAppointments />} />
            <Route path="/verify/:code" element={<VerifyDocument />} />
            <Route path="/consultation/:appointmentId" element={<ConsultationPage />} />

            {/* Patient Portal */}
            <Route path="/patient" element={
              <ProtectedRoute allowedRoles={['patient']}>
                <PatientLayout />
              </ProtectedRoute>
            }>
              <Route index element={<PatientDashboard />} />
              <Route path="doctors" element={<PublicDoctors />} />
              <Route path="doctors/:id" element={<PublicDoctorProfile />} />
              <Route path="appointments" element={<Appointments />} />
              <Route path="appointments/:id" element={<AppointmentDetails />} />
              <Route path="records" element={<MyRecords defaultTab="records" />} />
              <Route path="prescriptions" element={<MyRecords defaultTab="prescriptions" />} />
              <Route path="labs" element={<MyRecords defaultTab="labs" />} />
              <Route path="health" element={<Health />} />
              <Route path="ai" element={<AiAssistant />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="profile" element={<SharedProfile />} />
              <Route path="settings" element={<Settings />} />
            </Route>

            {/* Receptionist Portal */}
            <Route path="/receptionist" element={
              <ProtectedRoute allowedRoles={['receptionist']}>
                <ReceptionistLayout />
              </ProtectedRoute>
            }>
              <Route index element={<ReceptionistDashboard />} />
              <Route path="patients" element={<ReceptionistPatients />} />
              <Route path="appointments" element={<ReceptionistAppointments />} />
              <Route path="queue" element={<ReceptionistQueue />} />
              <Route path="profile" element={<SharedProfile />} />
            </Route>

            {/* Doctor Portal */}
            <Route path="/doctor" element={
              <ProtectedRoute allowedRoles={['doctor']}>
                <DoctorLayout />
              </ProtectedRoute>
            }>
              <Route index element={<DoctorDashboard />} />
              <Route path="schedule" element={<ScheduleHub defaultTab="appointments" />} />
              <Route path="appointments" element={<ScheduleHub defaultTab="appointments" />} />
              <Route path="patients" element={<DoctorPatients />} />
              <Route path="patients/:id" element={<DoctorPatientDetails />} />
              <Route path="clinical" element={<ClinicalHub defaultTab="prescriptions" />} />
              <Route path="prescriptions" element={<ClinicalHub defaultTab="prescriptions" />} />
              <Route path="notes" element={<ClinicalHub defaultTab="notes" />} />
              <Route path="labs" element={<ClinicalHub defaultTab="labs" />} />
              <Route path="ai" element={<AiScribe />} />
              <Route path="profile" element={<SharedProfile />} />
              <Route path="settings" element={<DoctorSettings />} />
            </Route>

            {/* Admin Portal (Single ADMIN01 account) */}
            <Route path="/admin" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminLayout />
              </ProtectedRoute>
            }>
              <Route index element={<AdminOverview />} />
              <Route path="accounts" element={<AdminAccounts defaultTab="patients" />} />
              <Route path="doctors" element={<AdminAccounts defaultTab="doctors" />} />
              <Route path="patients" element={<AdminAccounts defaultTab="patients" />} />
              <Route path="appointments" element={<AdminAppointments />} />
              <Route path="pharmacy" element={<AdminPharmacyDesk />} />
              <Route path="profile" element={<SharedProfile />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
          </Routes>
        </Suspense>
      </main>
    </div>
  );
}

function App() {
  const initAuth = useAuthStore(state => state.initAuth);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}

export default App;
