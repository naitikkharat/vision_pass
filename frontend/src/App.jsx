import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { Login } from './pages/Login';

// Pages
import { Overview } from './pages/Overview';
import { LiveAttendance } from './pages/LiveAttendance';
import { DailySummary } from './pages/DailySummary';
import { AttendanceHistory } from './pages/AttendanceHistory';
import { EmployeeManagement } from './pages/EmployeeManagement';
import { ShiftConfiguration } from './pages/ShiftConfiguration';
import { ManualReview } from './pages/ManualReview';
import { CameraManagement } from './pages/CameraManagement';
import { ReportsExport } from './pages/ReportsExport';
import { AuditLogs } from './pages/AuditLogs';

import { api } from './api/client';

function MainApp() {
  const { isAuthenticated, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [cameraStatus, setCameraStatus] = useState('CONNECTED');
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    if (!isAuthenticated) return;

    const pollStatus = async () => {
      try {
        const stats = await api.getOverview();
        if (stats.cameras && stats.cameras.length > 0) {
          setCameraStatus(stats.cameras[0].status);
        }
        setPendingCount(stats.pending_reviews || 0);
      } catch (err) {
        // silently catch
      }
    };

    pollStatus();
    const interval = setInterval(pollStatus, 5000);
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar cameraStatus={cameraStatus} />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          pendingReviewsCount={pendingCount}
        />

        <main className="flex-1 overflow-y-auto p-6 lg:p-8 bg-gradient-to-b from-slate-950 via-slate-900/50 to-slate-950">
          <div className="max-w-7xl mx-auto">
            {activeTab === 'overview' && <Overview onNavigate={setActiveTab} />}
            {activeTab === 'live' && <LiveAttendance />}
            {activeTab === 'daily-summary' && <DailySummary />}
            {activeTab === 'history' && <AttendanceHistory />}
            {activeTab === 'employees' && <EmployeeManagement />}
            {activeTab === 'shifts' && <ShiftConfiguration />}
            {activeTab === 'reviews' && <ManualReview />}
            {activeTab === 'cameras' && <CameraManagement />}
            {activeTab === 'reports' && <ReportsExport />}
            {activeTab === 'audit' && <AuditLogs />}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}
