import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Filter,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { ConfirmModal } from '../components/ConfirmModal';
import { ProofModal } from '../components/ProofModal';
import { RejectionModal } from '../components/RejectionModal';
import { Transaction } from '../types';

export const PendingApprovals: React.FC = () => {
  const [pendingList, setPendingList] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'CUSTOMER_TRANSFER' | 'SUPPLIER_PAYMENT' | 'MAIN_DEPOSIT'>('ALL');

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [rejectingTx, setRejectingTx] = useState<Transaction | null>(null);
  const [approvingTx, setApprovingTx] = useState<Transaction | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchPending = async () => {
    setLoading(true);
    try {
      const data = await api.getPendingTransactions();
      setPendingList(data.pendingTransactions || []);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'فشل جلب المعاملات المعلقة' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPending();
  }, []);

  const handleApprove = async () => {
    if (!approvingTx) return;
    setActionLoading(true);
    setMessage(null);
    try {
      const res = await api.approveTransaction(approvingTx.id);
      setMessage({ type: 'success', text: res.message });
      setApprovingTx(null);
      fetchPending();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'فشل اعتماد المعاملة' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectConfirm = async (reason: string) => {
    if (!rejectingTx) return;
    setMessage(null);
    try {
      const res = await api.rejectTransaction(rejectingTx.id, reason);
      setMessage({ type: 'success', text: res.message });
      setRejectingTx(null);
      fetchPending();
    } catch (err: any) {
      throw err;
    }
  };

  const filteredTransactions = pendingList.filter((tx) => {
    if (activeFilter === 'ALL') return true;
    return tx.type === activeFilter;
  });

  const getTypeName = (type: string) => {
    switch (type) {
      case 'CUSTOMER_TRANSFER':
        return 'تحويل عميل إلكتروني';
      case 'SUPPLIER_PAYMENT':
        return 'دفعة مورد';
      case 'MAIN_DEPOSIT':
        return 'توريد للخزينة الرئيسية';
      default:
        return type;
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xl">
        <div>
          <h2 className="text-xl font-black text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
            <Clock className="w-6 h-6 text-amber-600" /> مركز الموافقات المعلقة
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            مراجعة واعتماد تحويلات العملاء ودفعات الموردين وتوريدات الفروع للخزينة الرئيسية
          </p>
        </div>

        <button
          onClick={fetchPending}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold text-xs transition cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث القائمة</span>
        </button>
      </div>

      {/* Message Toast */}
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

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-zinc-100 dark:bg-zinc-800/60 p-2 rounded-2xl border border-zinc-200 dark:border-zinc-800">
        <button
          onClick={() => setActiveFilter('ALL')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeFilter === 'ALL'
              ? 'bg-amber-600 text-white shadow'
              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700'
          }`}
        >
          الكل ({pendingList.length})
        </button>
        <button
          onClick={() => setActiveFilter('CUSTOMER_TRANSFER')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeFilter === 'CUSTOMER_TRANSFER'
              ? 'bg-amber-600 text-white shadow'
              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700'
          }`}
        >
          تحويلات العملاء ({pendingList.filter((t) => t.type === 'CUSTOMER_TRANSFER').length})
        </button>
        <button
          onClick={() => setActiveFilter('SUPPLIER_PAYMENT')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeFilter === 'SUPPLIER_PAYMENT'
              ? 'bg-amber-600 text-white shadow'
              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700'
          }`}
        >
          دفعات الموردين ({pendingList.filter((t) => t.type === 'SUPPLIER_PAYMENT').length})
        </button>
        <button
          onClick={() => setActiveFilter('MAIN_DEPOSIT')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeFilter === 'MAIN_DEPOSIT'
              ? 'bg-amber-600 text-white shadow'
              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700'
          }`}
        >
          توريد للرئيسية ({pendingList.filter((t) => t.type === 'MAIN_DEPOSIT').length})
        </button>
      </div>

      {/* List */}
      {loading ? (
        <div className="p-12 text-center text-sm font-bold text-zinc-400">جاري تحميل المعاملات المعلقة...</div>
      ) : filteredTransactions.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow">
          <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3 opacity-60" />
          <h3 className="text-base font-bold text-zinc-700 dark:text-zinc-300">لا توجد معاملات معلقة حالياً</h3>
          <p className="text-xs text-zinc-400 mt-1">تمت مراجعة واعتماد جميع الطلبات بنجاح</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTransactions.map((tx) => (
            <div
              key={tx.id}
              className="rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-xl flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                  <div>
                    <span className="inline-block px-3 py-1 rounded-full text-[11px] font-black bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200 border border-amber-300/30">
                      {getTypeName(tx.type)}
                    </span>
                    <p className="text-[11px] text-zinc-400 mt-1 font-mono">{tx.reference_number}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-black text-amber-600 dark:text-amber-400">
                      {tx.amount.toLocaleString('ar-EG')}
                    </span>
                    <span className="text-xs text-zinc-500 mr-1 font-bold">ج.م</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-zinc-400">الفرع:</span>{' '}
                    <span className="font-bold text-zinc-800 dark:text-zinc-200">فرع {tx.branch_name || 'غير محدد'}</span>
                  </div>
                  <div>
                    <span className="text-zinc-400">الموظف:</span>{' '}
                    <span className="font-bold text-zinc-800 dark:text-zinc-200">{tx.employee_name || 'السيستم'}</span>
                  </div>
                  {tx.supplier_name && (
                    <div className="col-span-2">
                      <span className="text-zinc-400">اسم المورد:</span>{' '}
                      <span className="font-bold text-purple-600 dark:text-purple-400">{tx.supplier_name}</span>
                    </div>
                  )}
                  {tx.notes && (
                    <div className="col-span-2">
                      <span className="text-zinc-400">ملاحظات:</span>{' '}
                      <span className="font-semibold text-zinc-700 dark:text-zinc-300">{tx.notes}</span>
                    </div>
                  )}
                </div>

                {tx.proof_url && (
                  <button
                    onClick={() => setProofUrl(tx.proof_url!)}
                    className="w-full flex items-center justify-center gap-2 p-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-xs font-bold border border-zinc-200 dark:border-zinc-700 transition cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    <span>عرض صورة/ملف الإثبات المرفق</span>
                  </button>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  onClick={() => setApprovingTx(tx)}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 shadow cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>اعتماد وموافقة</span>
                </button>
                <button
                  onClick={() => setRejectingTx(tx)}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 shadow cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  <span>رفض الطلب</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Proof Modal */}
      <ProofModal isOpen={!!proofUrl} onClose={() => setProofUrl(null)} imageUrl={proofUrl} />

      {/* Confirm Approve Modal */}
      <ConfirmModal
        isOpen={!!approvingTx}
        onClose={() => setApprovingTx(null)}
        onConfirm={handleApprove}
        title="تأكيد اعتماد المعاملة"
        message={`هل أنت تأكد من موافقتك واعتماد المعاملة رقم (${approvingTx?.reference_number}) بمبلغ (${approvingTx?.amount} ج.م)؟ سيتم ترحيل القيد المحاسبي فوراً.`}
        confirmText="تأكيد الاعتماد"
        loading={actionLoading}
      />

      {/* Rejection Modal */}
      <RejectionModal
        isOpen={!!rejectingTx}
        onClose={() => setRejectingTx(null)}
        onConfirm={handleRejectConfirm}
        title={`رفض المعاملة (${rejectingTx?.reference_number})`}
      />
    </div>
  );
};
