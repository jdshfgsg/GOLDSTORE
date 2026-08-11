import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  History,
  RotateCcw,
  Search,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { ConfirmModal } from '../components/ConfirmModal';
import { ProofModal } from '../components/ProofModal';
import { useAuth } from '../context/AuthContext';
import { Transaction } from '../types';

export const Transactions: React.FC = () => {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter States
  const [branchId, setBranchId] = useState<string>('');
  const [type, setType] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [reversingTx, setReversingTx] = useState<Transaction | null>(null);
  const [reversalReason, setReversalReason] = useState<string>('');
  const [actionLoading, setActionLoading] = useState(false);

  const isOwnerOrAdmin = user?.role === 'OWNER' || user?.role === 'ADMIN';

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const res = await api.getTransactionHistory({
        branch_id: branchId ? Number(branchId) : undefined,
        type: type || undefined,
        status: status || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        search: search || undefined,
        page,
        limit: 15,
      });

      setTransactions(res.transactions || []);
      setTotalPages(res.pagination?.total_pages || 1);
      setTotalCount(res.pagination?.total || 0);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'فشل جلب سجل المعاملات' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [branchId, type, status, startDate, endDate, page]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchHistory();
  };

  const handleReverseConfirm = async () => {
    if (!reversingTx || !reversalReason) return;
    setActionLoading(true);
    setMessage(null);
    try {
      const res = await api.reverseTransaction(reversingTx.id, reversalReason);
      setMessage({ type: 'success', text: res.message });
      setReversingTx(null);
      setReversalReason('');
      fetchHistory();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'فشل إلغاء وعكس العملية' });
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (s: string) => {
    switch (s) {
      case 'APPROVED':
        return <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">معتمدة ✓</span>;
      case 'PENDING':
        return <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-amber-500/10 border border-amber-500/30 text-amber-400">قيد الانتظار ⏳</span>;
      case 'REJECTED':
        return <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-red-500/10 border border-red-500/30 text-red-400">مرفوضة ✕</span>;
      case 'CANCELLED':
        return <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-slate-800 border border-slate-700 text-slate-400">ملغاة ⟲</span>;
      default:
        return s;
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="bg-[#16161A] p-6 rounded-2xl border border-[#1F2937] shadow-xl">
        <h2 className="text-lg font-black text-white flex items-center gap-2">
          <History className="w-5 h-5 text-amber-500" /> سجل المعاملات والعمليات المالية (الدفتر الكامل)
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          البحث والتصفية في جميع العمليات المالية والمصروفات والتحويلات المسجلة بالنظام
        </p>
      </div>

      {message && (
        <div
          className={`p-4 rounded-xl border text-xs font-bold flex items-center justify-between ${
            message.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-red-500/10 border-red-500/30 text-red-400'
          }`}
        >
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} className="font-bold hover:underline">
            إغلاق
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-[#16161A] p-6 rounded-2xl border border-[#1F2937] shadow-xl space-y-4">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* Branch Filter */}
          {isOwnerOrAdmin && (
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">الفرع</label>
              <select
                value={branchId}
                onChange={(e) => {
                  setBranchId(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
              >
                <option value="">جميع الفروع</option>
                <option value="1">فرع مسكن</option>
                <option value="2">فرع الخلفاوي</option>
                <option value="3">فرع المطرية</option>
              </select>
            </div>
          )}

          {/* Type Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">نوع العملية</label>
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
            >
              <option value="">جميع الأنواع</option>
              <option value="CUSTOMER_TRANSFER">تحويل عميل إلكتروني</option>
              <option value="EXPENSE">مصروفات الفرع</option>
              <option value="SUPPLIER_PAYMENT">دفعة مورد</option>
              <option value="MAIN_DEPOSIT">توريد للرئيسية</option>
              <option value="MAIN_FUND_BRANCH">تمويل الفرع من الرئيسية</option>
              <option value="BRANCH_WITHDRAW_MAIN">سحب من الفرع للرئيسية</option>
              <option value="SALARY_WITHDRAWAL">مسحوبات مرتبات</option>
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">الحالة</label>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
            >
              <option value="">جميع الحالات</option>
              <option value="APPROVED">معتمدة</option>
              <option value="PENDING">قيد الانتظار</option>
              <option value="REJECTED">مرفوضة</option>
              <option value="CANCELLED">ملغاة/معكوسة</option>
            </select>
          </div>

          {/* Date range */}
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">من تاريخ</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">إلى تاريخ</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
            />
          </div>

          {/* Search box */}
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-1">كلمة البحث</label>
            <div className="relative">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="رقم مرجعي، اسم موظف..."
                className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 pr-7 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
              <Search className="absolute right-2 top-3 w-3.5 h-3.5 text-slate-400" />
            </div>
          </div>
        </form>
      </div>

      {/* Transactions Table / List */}
      <div className="bg-[#16161A] rounded-2xl border border-[#1F2937] shadow-xl overflow-hidden">
        <div className="p-4 border-b border-[#1F2937] flex items-center justify-between">
          <span className="text-xs font-bold text-slate-400">إجمالي النتائج: {totalCount} معاملة</span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-xs font-bold text-slate-400">جاري تحميل سجل المعاملات...</div>
        ) : transactions.length === 0 ? (
          <div className="p-12 text-center text-xs font-bold text-slate-400">لا توجد معاملات مطابقة للبحث</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#1A1A1E] text-slate-400 border-b border-[#1F2937]">
                <tr>
                  <th className="p-3">رقم المرجع</th>
                  <th className="p-3">نوع العملية</th>
                  <th className="p-3">الفرع</th>
                  <th className="p-3">المبلغ (ج.م)</th>
                  <th className="p-3">الموظف / الجهة</th>
                  <th className="p-3">الحالة</th>
                  <th className="p-3">التاريخ والوقت</th>
                  <th className="p-3 text-center">الإجراءات والملفات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#1A1A1E]/60 transition">
                    <td className="p-3 font-mono font-bold text-slate-200">{tx.reference_number}</td>
                    <td className="p-3 font-bold text-slate-300">{tx.type}</td>
                    <td className="p-3 font-medium text-slate-400">فرع {tx.branch_name || 'عام'}</td>
                    <td className="p-3 font-black text-amber-500 text-sm">
                      {tx.amount.toLocaleString('ar-EG')}
                    </td>
                    <td className="p-3 font-medium text-slate-300">
                      {tx.supplier_name || tx.employee_name || 'السيستم'}
                    </td>
                    <td className="p-3">{getStatusBadge(tx.status)}</td>
                    <td className="p-3 text-slate-500 text-[11px]">
                      {new Date(tx.created_at).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        {tx.proof_url && (
                          <button
                            onClick={() => setProofUrl(tx.proof_url!)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                            title="عرض الإثبات"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}

                        {isOwnerOrAdmin && tx.status === 'APPROVED' && (
                          <button
                            onClick={() => setReversingTx(tx)}
                            className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition"
                            title="إلغاء وعكس القيد المحاسبي"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        <div className="p-4 border-t border-[#1F2937] flex items-center justify-between">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1A1A1E] text-slate-300 text-xs font-bold disabled:opacity-40 hover:bg-[#24242B]"
          >
            <ChevronRight className="w-4 h-4" />
            <span>السابق</span>
          </button>

          <span className="text-xs font-bold text-slate-400">
            صفحة {page} من {totalPages}
          </span>

          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1A1A1E] text-slate-300 text-xs font-bold disabled:opacity-40 hover:bg-[#24242B]"
          >
            <span>التالي</span>
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Proof Viewer Modal */}
      <ProofModal isOpen={!!proofUrl} onClose={() => setProofUrl(null)} imageUrl={proofUrl} />

      {/* Reversal Confirmation Modal */}
      {reversingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#16161A] p-6 shadow-2xl border border-[#1F2937] text-slate-200">
            <h3 className="text-sm font-bold text-red-400 mb-2 flex items-center gap-2">
              <RotateCcw className="w-5 h-5" /> إلغاء وعكس العملية المحاسبية
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              سيتم ترحيل قيد تسوية عكسي بالكامل لإلغاء المعاملة رقم ({reversingTx.reference_number}).
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">سبب إلغاء وعكس العملية *</label>
                <input
                  type="text"
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  placeholder="سبب العكس..."
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReversingTx(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-white/5"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleReverseConfirm}
                  disabled={actionLoading || !reversalReason}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-500 text-white disabled:opacity-50"
                >
                  {actionLoading ? 'جاري العكس...' : 'تأكيد العكس والتعديل'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
