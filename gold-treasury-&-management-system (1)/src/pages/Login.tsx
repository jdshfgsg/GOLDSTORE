import { KeyRound, Lock, User as UserIcon } from 'lucide-react';
import React, { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export const Login: React.FC = () => {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setError('يرجى إدخال اسم المستخدم وكلمة المرور');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await api.login(username, password);
      login(res.token, res.user);
    } catch (err: any) {
      setError(err.message || 'فشل تسجيل الدخول. يرجى التأكد من البيانات المخزنة.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
  };

  return (
    <div className="min-h-screen w-full bg-[#0A0A0B] text-[#E2E8F0] flex items-center justify-center p-4 relative" dir="rtl">
      {/* Geometric Corner Accents */}
      <div className="fixed top-0 right-0 w-3 h-3 bg-amber-500"></div>
      <div className="fixed bottom-0 left-0 w-3 h-3 bg-amber-500"></div>

      <div className="w-full max-w-md rounded-2xl bg-[#16161A] border border-[#1F2937] shadow-2xl p-6 sm:p-8 relative">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-amber-500 text-black font-black text-2xl shadow-lg shadow-amber-500/20">
            G
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">نظام GOLD المالي والإداري</h1>
          <p className="text-xs text-slate-400 mt-1">إدارة الخزينة الرئيسية والفروع والمرتبات والشيفتات</p>
        </div>

        {/* Quick Test Login Buttons */}
        <div className="mb-6 rounded-xl bg-[#1A1A1E] p-3.5 border border-[#1F2937]">
          <p className="text-[11px] font-bold text-slate-400 mb-2 flex items-center gap-1">
            <KeyRound className="w-3.5 h-3.5 text-amber-500" /> تسجيل دخول سريع للتجربة:
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => handleQuickLogin('owner', 'goldowner123')}
              className="px-2.5 py-1.5 rounded-lg bg-[#222228] hover:bg-[#2A2A32] text-amber-400 border border-[#334155] transition text-right font-bold cursor-pointer"
            >
              👑 المالك (owner)
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('youssef', '123456')}
              className="px-2.5 py-1.5 rounded-lg bg-[#222228] hover:bg-[#2A2A32] text-slate-300 border border-[#334155] transition text-right font-medium cursor-pointer"
            >
              👤 يوسف (مسكن)
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('ziad', '123456')}
              className="px-2.5 py-1.5 rounded-lg bg-[#222228] hover:bg-[#2A2A32] text-slate-300 border border-[#334155] transition text-right font-medium cursor-pointer"
            >
              👤 زياد (الخلفاوي)
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('moaaz', '123456')}
              className="px-2.5 py-1.5 rounded-lg bg-[#222228] hover:bg-[#2A2A32] text-slate-300 border border-[#334155] transition text-right font-medium cursor-pointer"
            >
              👤 معاذ (المطرية)
            </button>
          </div>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">اسم المستخدم</label>
            <div className="relative">
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="أدخل اسم المستخدم..."
                required
                className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 pr-10 text-xs text-white focus:outline-none focus:border-amber-500"
              />
              <UserIcon className="absolute right-3 top-3.5 w-4 h-4 text-slate-500" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">كلمة المرور</label>
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="أدخل كلمة المرور..."
                required
                className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 pr-10 text-xs text-white focus:outline-none focus:border-amber-500"
              />
              <Lock className="absolute right-3 top-3.5 w-4 h-4 text-slate-500" />
            </div>
          </div>

          {error && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-bold">{error}</div>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-black font-bold text-xs shadow-lg shadow-amber-500/20 transition cursor-pointer disabled:opacity-50 mt-2"
          >
            {loading ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول'}
          </button>
        </form>
      </div>
    </div>
  );
};
