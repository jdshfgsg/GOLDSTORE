import { Building2, Coins, ArrowUpRight, ArrowDownLeft, Plus, Minus, RefreshCw } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { TreasuryBalancesResponse } from '../types';

export const TreasuryManagement: React.FC = () => {
  const { user } = useAuth();
  const [balances, setBalances] = useState<TreasuryBalancesResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal State
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [actionType, setActionType] = useState<'ADD' | 'WITHDRAW'>('ADD');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [modalLoading, setModalLoading] = useState(false);

  const isOwnerOrAdmin = user?.role === 'OWNER' || user?.role === 'ADMIN';

  const fetchBalances = async () => {
    setLoading(true);
    try {
      const data = await api.getTreasuryBalances();
      setBalances(data);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'فشل جلب أرصدة الخزائن' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBalances();
  }, []);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !reason) return;
    setModalLoading(true);
    setMessage(null);
    try {
      const res = await api.mainTreasuryManual(actionType, Number(amount), reason);
      setMessage({ type: 'success', text: res.message });
      setManualModalOpen(false);
      setAmount('');
      setReason('');
      fetchBalances();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'فشل إجراء العملية' });
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xl">
        <div>
          <h2 className="text-xl font-black text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <Coins className="w-6 h-6 text-amber-600" /> إدارة الخزائن والسيولة المالية
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            متابعة أرصدة الخزينة الرئيسية وخزائن الفروع المحسوبة بدقة من قيود الدفتر المالي
          </p>
        </div>

        <button
          onClick={fetchBalances}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold text-xs transition cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث الأرصدة</span>
        </button>
      </div>

      {message && (
        <div
          className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between ${
            message.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} className="font-bold hover:underline">
            إغلاق
          </button>
        </div>
      )}

      {/* Main Treasury Highlight Card (Owner / Admin) */}
      {isOwnerOrAdmin && (
        <div className="rounded-3xl p-6 bg-gradient-to-br from-amber-900 via-amber-950 to-black text-amber-50 border border-amber-800/40 shadow-2xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-extrabold bg-yellow-400 text-amber-950">
              🏛️ الخزينة المركزية الرئيسية
            </span>
            <div className="text-3xl sm:text-4xl font-black tracking-tight text-white">
              {balances?.mainTreasury?.balance?.toLocaleString('ar-EG') || 0} <span className="text-sm text-amber-300 font-normal">جنيه مصري</span>
            </div>
            <p className="text-xs text-amber-200/80">جميع العمليات الواردة والصادرة يتم تسجيلها تلقائياً بقيود محاسبية غير قابلة للتعديل</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <button
              onClick={() => {
                setActionType('ADD');
                setManualModalOpen(true);
              }}
              className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 text-amber-950 font-black text-xs hover:brightness-110 transition shadow-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة رأس مال / إيداع</span>
            </button>
            <button
              onClick={() => {
                setActionType('WITHDRAW');
                setManualModalOpen(true);
              }}
              className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-amber-900/60 hover:bg-amber-900 text-amber-100 font-bold text-xs border border-amber-700/50 transition cursor-pointer"
            >
              <Minus className="w-4 h-4" />
              <span>سحب إداري</span>
            </button>
          </div>
        </div>
      )}

      {/* Branch Treasuries Grid */}
      <div className="space-y-4">
        <h3 className="text-base font-black text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-amber-600" /> خزائن الفروع المعتمدة
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {balances?.branchTreasuries?.map((b) => (
            <div
              key={b.id}
              className="rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-xl space-y-4 relative overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <div>
                  <h4 className="font-black text-sm text-zinc-900 dark:text-zinc-100">فرع {b.branch_name}</h4>
                  <span className="text-[10px] text-zinc-400 font-mono">كود الفرع: {b.branch_code}</span>
                </div>
                <div className="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600">
                  <Coins className="w-5 h-5" />
                </div>
              </div>

              <div>
                <span className="text-xs text-zinc-400 font-medium">الرصيد الدفتري الحالي</span>
                <div className="text-2xl font-black text-zinc-900 dark:text-zinc-100 mt-1">
                  {b.balance.toLocaleString('ar-EG')} <span className="text-xs text-zinc-500 font-normal">ج.م</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Manual Action Modal */}
      {manualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800">
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 mb-4">
              {actionType === 'ADD' ? 'إضافة أموال إلى الخزينة الرئيسية' : 'سحب أموال من الخزينة الرئيسية'}
            </h3>

            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">المبلغ (ج.م) *</label>
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="أدخل المبلغ..."
                  required
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 p-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">سبب / بيان العملية *</label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="بيان يظهر في قيود الدفتر المالي..."
                  required
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 p-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setManualModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50"
                >
                  {modalLoading ? 'جاري التنفيذ...' : 'تأكيد العملية'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
