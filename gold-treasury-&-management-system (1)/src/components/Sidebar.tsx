import {
  BarChart3,
  Building2,
  CheckSquare,
  Clock,
  Coins,
  FileCheck2,
  History,
  LayoutDashboard,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose, activeTab, setActiveTab }) => {
  const { user } = useAuth();
  const { pendingCounts } = useNotifications();

  const isOwnerOrAdmin = user?.role === 'OWNER' || user?.role === 'ADMIN';

  const menuItems = [
    {
      id: 'dashboard',
      label: 'لوحة التحكم',
      icon: LayoutDashboard,
      show: true,
    },
    {
      id: 'pending',
      label: 'الموافقات المعلقة',
      icon: CheckSquare,
      show: isOwnerOrAdmin,
      badge: pendingCounts.totalPending > 0 ? pendingCounts.totalPending : null,
      badgeColor: 'bg-red-500 text-white',
    },
    {
      id: 'treasury',
      label: isOwnerOrAdmin ? 'الخزينة الرئيسية والمالية' : 'خزينة الفرع',
      icon: Coins,
      show: true,
    },
    {
      id: 'branches',
      label: 'الفروع والخزائن',
      icon: Building2,
      show: isOwnerOrAdmin,
    },
    {
      id: 'employees',
      label: isOwnerOrAdmin ? 'الموظفين والمرتبات' : 'راتبي ومسحوباتي',
      icon: Users,
      show: true,
    },
    {
      id: 'transactions',
      label: 'سجل المعاملات والعمليات',
      icon: History,
      show: true,
    },
    {
      id: 'closings',
      label: 'التقفيل والشيفت اليومي',
      icon: FileCheck2,
      show: true,
    },
    {
      id: 'attendance',
      label: 'الحضور والانصراف (GPS)',
      icon: Clock,
      show: true,
    },
    {
      id: 'reports',
      label: 'التقارير المالية والتحليلات',
      icon: BarChart3,
      show: isOwnerOrAdmin,
    },
    {
      id: 'audit',
      label: 'سجل تدقيق النظام',
      icon: ShieldAlert,
      show: isOwnerOrAdmin,
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} />}

      {/* Sidebar Drawer */}
      <aside
        className={`fixed top-16 bottom-0 right-0 z-40 w-64 bg-[#111114] text-slate-200 border-l border-[#1F2937] shadow-2xl transition-transform duration-300 ease-in-out flex flex-col justify-between ${
          isOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
        dir="rtl"
      >
        <div className="p-4 overflow-y-auto space-y-1">
          <div className="flex items-center justify-between px-3 py-2 mb-2 lg:hidden border-b border-[#1F2937]">
            <span className="font-bold text-xs uppercase tracking-wider text-slate-400">القائمة الرئيسية</span>
            <button onClick={onClose} className="p-1 text-slate-400 hover:text-white rounded-lg">
              <X className="w-5 h-5" />
            </button>
          </div>

          {menuItems
            .filter((item) => item.show)
            .map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    if (window.innerWidth < 1024) onClose();
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-l-md text-xs font-bold transition cursor-pointer ${
                    isActive
                      ? 'bg-amber-500/10 border-r-4 border-amber-500 text-amber-500'
                      : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-amber-500' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </div>

                  {item.badge !== undefined && item.badge !== null && (
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${item.badgeColor}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
        </div>

        {/* Footer info */}
        <div className="p-4 border-t border-[#1F2937] bg-[#0F0F12] text-center">
          <div className="flex items-center justify-center gap-1.5 mb-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <p className="text-[11px] font-bold text-amber-500 uppercase tracking-wide">GOLD FINANCIAL</p>
          </div>
          <p className="text-[10px] font-mono text-slate-500">v2026.1 • Geometric Balance</p>
        </div>
      </aside>
    </>
  );
};
