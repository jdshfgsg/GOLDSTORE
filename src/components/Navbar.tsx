import { Bell, KeyRound, LogOut, Menu, ShieldCheck, User as UserIcon } from 'lucide-react';
import React, { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';

interface NavbarProps {
  toggleSidebar: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ toggleSidebar, setActiveTab }) => {
  const { user, logout } = useAuth();
  const { notifications, unreadCount, pendingCounts, markRead } = useNotifications();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    setPasswordLoading(true);
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      setPasswordMsg({ type: 'success', text: res.message });
      setCurrentPassword('');
      setNewPassword('');
      setTimeout(() => setShowPasswordModal(false), 1500);
    } catch (err: any) {
      setPasswordMsg({ type: 'error', text: err.message || 'فشل تغيير كلمة المرور' });
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-[#1F2937] bg-[#0F0F12]/90 backdrop-blur-md text-[#E2E8F0] px-4 md:px-8 shadow-2xl" dir="rtl">
      {/* Left / Start: Toggle & Logo */}
      <div className="flex items-center gap-4">
        <button
          onClick={toggleSidebar}
          className="p-2 text-slate-400 hover:text-white rounded-xl bg-[#1A1A1E] border border-[#334155] hover:bg-[#24242B] transition cursor-pointer"
          title="القائمة"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500 text-black font-black text-xl shadow-lg shadow-amber-500/20">
            G
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold tracking-tight text-amber-500">GOLD</span>
            <span className="hidden sm:inline-block text-xs font-light text-slate-400 tracking-wider">
              FINANCIAL SYSTEM
            </span>
          </div>
        </div>
      </div>

      {/* Right / End: Actions, Badges & Profile */}
      <div className="flex items-center gap-2 md:gap-4">
        {/* Branch / Role Badge */}
        {user?.role === 'EMPLOYEE' && user.branch_name && (
          <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-md text-xs font-bold bg-amber-500/10 border border-amber-500/30 text-amber-400">
            📍 فرع {user.branch_name}
          </span>
        )}

        {user?.role === 'OWNER' && (
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-black bg-amber-500 text-black shadow-md shadow-amber-500/20">
            👑 المالك
          </span>
        )}

        {user?.role === 'ADMIN' && (
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-bold bg-[#1A1A1E] text-amber-400 border border-[#334155]">
            🛡️ مدير النظام
          </span>
        )}

        {/* Pending Approvals Quick Badge for Admin/Owner */}
        {(user?.role === 'OWNER' || user?.role === 'ADMIN') && pendingCounts.totalPending > 0 && (
          <button
            onClick={() => setActiveTab('pending')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600/20 border border-red-500/40 text-red-400 hover:bg-red-600/30 transition cursor-pointer"
            title="الموافقات المعلقة"
          >
            <span>الموافقات</span>
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-white font-black text-[10px]">
              {pendingCounts.totalPending}
            </span>
          </button>
        )}

        {/* Notifications Bell */}
        <div className="relative">
          <button
            onClick={() => {
              setShowNotifications(!showNotifications);
              setShowUserMenu(false);
              if (!showNotifications && unreadCount > 0) {
                markRead();
              }
            }}
            className="relative p-2.5 text-slate-300 hover:text-white rounded-xl bg-[#1A1A1E] border border-[#334155] hover:bg-[#24242B] transition cursor-pointer"
            title="الإشعارات"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-black text-white border-2 border-[#0F0F12]">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown */}
          {showNotifications && (
            <div className="absolute left-0 mt-2 w-80 sm:w-96 rounded-2xl bg-[#16161A] text-slate-200 shadow-2xl border border-[#1F2937] overflow-hidden z-50 animate-fade-in">
              <div className="flex items-center justify-between border-b border-[#1F2937] px-4 py-3 bg-[#1A1A1E]">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-300">التنبيهات والإشعارات</h4>
                {unreadCount > 0 && (
                  <button onClick={() => markRead()} className="text-xs text-amber-500 hover:underline">
                    تحديد الكل كمقروء
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-[#1F2937]">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">لا توجد إشعارات حالياً</div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        if (n.related_entity_type === 'transaction') {
                          setActiveTab('pending');
                        }
                        setShowNotifications(false);
                      }}
                      className={`p-3.5 text-right hover:bg-white/5 transition cursor-pointer ${
                        n.is_read === 0 ? 'bg-amber-500/10' : ''
                      }`}
                    >
                      <div className="font-bold text-xs text-slate-200 mb-0.5">{n.title}</div>
                      <div className="text-xs text-slate-400 leading-snug">{n.message}</div>
                      <div className="text-[10px] font-mono text-slate-500 mt-1">
                        {new Date(n.created_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Menu Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              setShowUserMenu(!showUserMenu);
              setShowNotifications(false);
            }}
            className="flex items-center gap-2 p-1.5 rounded-xl bg-[#1A1A1E] border border-[#334155] hover:bg-[#24242B] transition cursor-pointer"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-700 text-amber-400 font-bold text-xs border border-slate-600">
              {user?.full_name?.charAt(0) || <UserIcon className="w-3.5 h-3.5" />}
            </div>
            <span className="hidden md:inline-block text-xs font-bold text-slate-200 max-w-[120px] truncate">
              {user?.full_name}
            </span>
          </button>

          {showUserMenu && (
            <div className="absolute left-0 mt-2 w-56 rounded-2xl bg-[#16161A] text-slate-200 shadow-2xl border border-[#1F2937] p-2 z-50 animate-fade-in">
              <div className="px-3 py-2 border-b border-[#1F2937] mb-1">
                <p className="font-bold text-xs truncate text-white">{user?.full_name}</p>
                <p className="text-[11px] font-mono text-slate-500 truncate">@{user?.username}</p>
              </div>

              <button
                onClick={() => {
                  setShowUserMenu(false);
                  setShowPasswordModal(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 rounded-xl transition cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-amber-500" />
                <span>تغيير كلمة المرور</span>
              </button>

              <button
                onClick={logout}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-red-400 hover:bg-red-500/10 rounded-xl transition cursor-pointer mt-1"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-sm rounded-2xl bg-[#16161A] shadow-2xl border border-[#1F2937] p-6 text-slate-200">
            <h3 className="text-base font-bold mb-4 flex items-center gap-2 text-white">
              <ShieldCheck className="w-5 h-5 text-amber-500" /> تغيير كلمة المرور
            </h3>

            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  كلمة المرور الحالية
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">
                  كلمة المرور الجديدة
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {passwordMsg && (
                <p
                  className={`text-xs p-2.5 rounded-lg border font-medium ${
                    passwordMsg.type === 'success' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-red-500/10 text-red-400 border-red-500/30'
                  }`}
                >
                  {passwordMsg.text}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-white/5"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-black disabled:opacity-50 cursor-pointer shadow-lg shadow-amber-500/20"
                >
                  {passwordLoading ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
};
