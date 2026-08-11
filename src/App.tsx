import React, { useState } from 'react';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';

import { AttendancePage } from './pages/AttendancePage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { Branches } from './pages/Branches';
import { Closings } from './pages/Closings';
import { Dashboard } from './pages/Dashboard';
import { Employees } from './pages/Employees';
import { Login } from './pages/Login';
import { PendingApprovals } from './pages/PendingApprovals';
import { ReportsPage } from './pages/ReportsPage';
import { Transactions } from './pages/Transactions';
import { TreasuryManagement } from './pages/TreasuryManagement';

const MainAppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-[#0A0A0B] text-[#E2E8F0] flex flex-col items-center justify-center p-4" dir="rtl">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-amber-500 text-black font-black text-2xl shadow-xl shadow-amber-500/20 mb-4 animate-pulse">
          G
        </div>
        <p className="text-xs font-bold text-amber-500 tracking-wider">GOLD FINANCIAL SYSTEM</p>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  const renderActiveView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard setActiveTab={setActiveTab} />;
      case 'pending':
        return <PendingApprovals />;
      case 'treasury':
        return <TreasuryManagement />;
      case 'branches':
        return <Branches />;
      case 'employees':
        return <Employees />;
      case 'transactions':
        return <Transactions />;
      case 'closings':
        return <Closings />;
      case 'attendance':
        return <AttendancePage />;
      case 'reports':
        return <ReportsPage />;
      case 'audit':
        return <AuditLogsPage />;
      default:
        return <Dashboard setActiveTab={setActiveTab} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-[#E2E8F0] font-sans relative selection:bg-amber-500 selection:text-black" dir="rtl">
      {/* Geometric Balance Corner Accents */}
      <div className="fixed top-0 right-0 w-2 h-2 bg-amber-500 pointer-events-none z-50"></div>
      <div className="fixed bottom-0 left-0 w-2 h-2 bg-amber-500 pointer-events-none z-50"></div>

      {/* Top Navbar */}
      <Navbar
        toggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      {/* Main Container */}
      <div className="flex">
        {/* Sidebar */}
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />

        {/* Content Area */}
        <main className="flex-1 lg:mr-64 p-4 md:p-8 max-w-7xl mx-auto transition-all duration-300 min-h-[calc(100vh-4rem)]">
          {renderActiveView()}
        </main>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <MainAppContent />
      </NotificationProvider>
    </AuthProvider>
  );
}
