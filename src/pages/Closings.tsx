import { CheckCircle2, FileCheck2, Calculator, AlertTriangle, ShieldCheck } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { DailyClosing } from '../types';

export const Closings: React.FC = () => {
  const { user } = useAuth();
  const [closings, setClosings] = useState<DailyClosing[]>([]);
  const [preview, setPreview] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Closing Form
  const [cashDrawerTotal, setCashDrawerTotal] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Admin Review Modal
  const [reviewingClosing, setReviewingClosing] = useState<DailyClosing | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);

  const [selectedBranchId, setSelectedBranchId] = useState<number | undefined>(undefined);
  const [branches, setBranches] = useState<{ branch_id: number; branch_name: string }[]>([]);

  const isOwnerOrAdmin = user?.role === 'OWNER' || user?.role === 'ADMIN';

  const fetchData = async () => {
    setLoading(true);
    try {
      const cData = await api.getClosings(selectedBranchId ? { branch_id: selectedBranchId } : {});
      setClosings(cData.closings || []);

      const pData = await api.getClosingPreview(selectedBranchId);
      setPreview(pData.preview);

      if (isOwnerOrAdmin && branches.length === 0) {
        const bData = await api.getTreasuryBalances();
        if (bData.branchTreasuries) {
          setBranches(bData.branchTreasuries.map((b) => ({ branch_id: b.branch_id, branch_name: b.branch_name })));
        }
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedBranchId]);

  const handleClosingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cashDrawerTotal) return;
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await api.submitDailyClosing(Number(cashDrawerTotal), note, selectedBranchId);
      setMessage({ type: 'success', text: `${res.message} - رقم المرجع: ${res.reference_number}` });
      setCashDrawerTotal('');
      setNote('');
      fetchData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'فشل تسليم تقفيلة اليوم' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingClosing) return;
    setReviewLoading(true);
    try {
      const res = await api.reviewClosing(reviewingClosing.id, reviewNote);
      setMessage({ type: 'success', text: res.message });
      setReviewingClosing(null);
      setReviewNote('');
      fetchData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'فشل اعتماد التقفيلة' });
    } finally {
      setReviewLoading(false);
    }
  };

  // Realtime Difference Calculation Preview
  const expectedBalance = preview?.expected_balance || 0;
  const actualInput = Number(cashDrawerTotal || 0);
  const liveDifference = actualInput - expectedBalance;

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="bg-[#16161A] p-6 rounded-2xl border border-[#1F2937] shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-amber-500" /> جرد وتقفيل الشيفت اليومي
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            مطابقة درج النقدية الفعلي مع الحركة المالية الدفترية المعالجة آلياً
          </p>
        </div>

        {isOwnerOrAdmin && branches.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-300">الفرع:</span>
            <select
              value={selectedBranchId || ''}
              onChange={(e) => setSelectedBranchId(e.target.value ? Number(e.target.value) : undefined)}
              className="rounded-xl border border-[#334155] bg-[#1A1A1E] px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
            >
              <option value="">جميع الفروع (أو الفرع 1)</option>
              {branches.map((b) => (
                <option key={b.branch_id} value={b.branch_id}>
                  فرع {b.branch_name}
                </option>
              ))}
            </select>
          </div>
        )}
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

      {/* Employee Closing Form & Live Preview */}
      {user?.role === 'EMPLOYEE' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Live Preview Card */}
          <div className="rounded-2xl bg-[#16161A] border border-[#1F2937] p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Calculator className="w-4 h-4 text-amber-500" /> ملخص الحركة الدفترية للشيفت الحالي
            </h3>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between p-2.5 rounded-xl bg-[#1A1A1E] border border-[#1F2937]">
                <span className="text-slate-400">رصيد الافتتاح:</span>
                <span className="font-bold text-slate-200">{preview?.opening_balance || 0} ج.م</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                <span>+ النقدية الواردة والتوريدات:</span>
                <span className="font-bold">+{preview?.money_in_total || 0} ج.م</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400">
                <span>- المصروفات اليومية:</span>
                <span className="font-bold">-{preview?.expenses_total || 0} ج.م</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
                <span>- دفعات الموردين:</span>
                <span className="font-bold">-{preview?.supplier_payments_total || 0} ج.م</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                <span>- مسحوبات المرتبات:</span>
                <span className="font-bold">-{preview?.salary_withdrawals_total || 0} ج.م</span>
              </div>

              <div className="p-4 rounded-xl bg-[#1A1A1E] text-amber-400 mt-3 border border-amber-500/30">
                <span className="text-[11px] font-bold text-amber-300">الرصيد الدفتري المتوقع بدرج النقدية</span>
                <div className="text-2xl font-black mt-1 text-white">
                  {expectedBalance.toLocaleString('ar-EG')} <span className="text-xs text-amber-400 font-normal">ج.م</span>
                </div>
              </div>
            </div>
          </div>

          {/* Submission Form */}
          <div className="rounded-2xl bg-[#16161A] border border-[#1F2937] p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white">تسليم وتقفيل الشيفت</h3>

            <form onSubmit={handleClosingSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">إجمالي المبلغ الفعلي بدرج النقدية (ج.م) *</label>
                <input
                  type="number"
                  step="0.01"
                  value={cashDrawerTotal}
                  onChange={(e) => setCashDrawerTotal(e.target.value)}
                  placeholder="قم بعد النقدية وإدخال الإجمالي هنا..."
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-base font-bold text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {cashDrawerTotal !== '' && (
                <div
                  className={`p-4 rounded-xl border text-xs font-bold ${
                    liveDifference === 0
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      : liveDifference < 0
                      ? 'bg-red-500/10 border-red-500/30 text-red-400'
                      : 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                  }`}
                >
                  <p>
                    النتيجة المحسوبة: {liveDifference === 0 ? 'مطابق تماماً (0 ج.م)' : liveDifference < 0 ? `عجز قدره (${Math.abs(liveDifference)} ج.م)` : `زيادة قدرها (${liveDifference} ج.م)`}
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات الشيفت (اختياري)</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="أي ملاحظات تخص الجرد..."
                  rows={3}
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !cashDrawerTotal}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs shadow-lg transition cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'جاري الحفظ وتسليم الشيفت...' : 'تأكيد وتسليم التقفيلة اليومية'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Closings History Table */}
      <div className="bg-[#16161A] rounded-2xl border border-[#1F2937] shadow-xl overflow-hidden space-y-4 p-6">
        <h3 className="text-sm font-bold text-white">سجل التقفيلات اليومية والشيفتات</h3>

        {closings.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">لا توجد تقفيلات مسجلة حتى الآن</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#1A1A1E] text-slate-400 border-b border-[#1F2937]">
                <tr>
                  <th className="p-3">رقم المرجع</th>
                  <th className="p-3">الفرع</th>
                  <th className="p-3">الموظف</th>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">الدرج الفعلي</th>
                  <th className="p-3">الرصيد المتوقع</th>
                  <th className="p-3">الفارق (عجز/زيادة)</th>
                  <th className="p-3">الحالة والمراجعة</th>
                  {isOwnerOrAdmin && <th className="p-3 text-center">الإجراء</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]">
                {closings.map((c) => (
                  <tr key={c.id} className="hover:bg-[#1A1A1E]/60 transition">
                    <td className="p-3 font-mono font-bold text-slate-200">{c.reference_number}</td>
                    <td className="p-3 font-bold text-slate-300">فرع {c.branch_name}</td>
                    <td className="p-3 text-slate-300">{c.employee_name}</td>
                    <td className="p-3 font-mono text-slate-400">{c.date}</td>
                    <td className="p-3 font-bold text-amber-500">{c.cash_drawer_total} ج.م</td>
                    <td className="p-3 font-bold text-slate-200">{c.expected_balance} ج.م</td>
                    <td className="p-3 font-bold">
                      {c.difference === 0 ? (
                        <span className="text-emerald-400">مطابق (0)</span>
                      ) : c.difference < 0 ? (
                        <span className="text-red-400">عجز ({c.difference} ج.م)</span>
                      ) : (
                        <span className="text-blue-400">زيادة (+{c.difference} ج.م)</span>
                      )}
                    </td>
                    <td className="p-3">
                      {c.status === 'REVIEWED' ? (
                        <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">تمت المراجعة ✓</span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-amber-500/10 border border-amber-500/30 text-amber-400">مقدم ⏳</span>
                      )}
                    </td>
                    {isOwnerOrAdmin && (
                      <td className="p-3 text-center">
                        {c.status !== 'REVIEWED' && (
                          <button
                            onClick={() => setReviewingClosing(c)}
                            className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-[11px] cursor-pointer"
                          >
                            اعتماد المراجعة
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Admin Review Modal */}
      {reviewingClosing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#16161A] p-6 shadow-2xl border border-[#1F2937] text-slate-200">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-500" /> اعتماد مراجعة التقفيلة اليومية
            </h3>

            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات الإدارة والمراجعة (اختياري)</label>
                <textarea
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="ملاحظات الاعتماد والمراجعة..."
                  rows={3}
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewingClosing(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-white/5"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={reviewLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-black disabled:opacity-50"
                >
                  {reviewLoading ? 'جاري الحفظ...' : 'تأكيد المراجعة والاعتماد'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
