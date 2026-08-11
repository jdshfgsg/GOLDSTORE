import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  Coins,
  FileCheck2,
  Plus,
  Receipt,
  Send,
  Upload,
  UserCheck,
  Wallet,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { ProofModal } from '../components/ProofModal';
import { useAuth } from '../context/AuthContext';
import { SalaryInfo, TreasuryBalancesResponse } from '../types';

interface DashboardProps {
  setActiveTab: (tab: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ setActiveTab }) => {
  const { user } = useAuth();
  const [balances, setBalances] = useState<TreasuryBalancesResponse | null>(null);
  const [salaryInfo, setSalaryInfo] = useState<SalaryInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Active Modals
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [modalLoading, setModalLoading] = useState(false);

  // Proof Modal
  const [proofModalUrl, setProofModalUrl] = useState<string | null>(null);

  // Form States
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState('نثريات');
  const [supplierName, setSupplierName] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState<number | ''>('');
  const [mainActionType, setMainActionType] = useState<'ADD' | 'WITHDRAW'>('ADD');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const isOwnerOrAdmin = user?.role === 'OWNER' || user?.role === 'ADMIN';

  const fetchData = async () => {
    setLoading(true);
    try {
      const bData = await api.getTreasuryBalances();
      setBalances(bData);

      if (bData.branchTreasuries && bData.branchTreasuries.length > 0) {
        setSelectedBranchId((prev) => prev || bData.branchTreasuries[0].branch_id);
      }

      if (user?.role === 'EMPLOYEE') {
        const sData = await api.getEmployeeSalary(user.id);
        setSalaryInfo(sData.salaryInfo);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  const resetForm = () => {
    setAmount('');
    setNotes('');
    setCategory('نثريات');
    setSupplierName('');
    setSourceName('');
    setSelectedFile(null);
    setActionError(null);
  };

  const closeModal = () => {
    setActiveModal(null);
    resetForm();
  };

  // Helper file upload
  const uploadProofFile = async (): Promise<number> => {
    if (!selectedFile) {
      throw new Error('يجب رفع صورة الإثبات أولاً');
    }
    const res = await api.uploadProof(selectedFile);
    return res.attachment_id;
  };

  // Submit Handlers
  const handleWithdrawSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setModalLoading(true);
    try {
      const res = await api.withdrawSalary(Number(amount), notes);
      setActionSuccess(res.message);
      closeModal();
      fetchData();
    } catch (err: any) {
      setActionError(err.message || 'فشل سحب المرتب');
    } finally {
      setModalLoading(false);
    }
  };

  const handleCustomerTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setModalLoading(true);
    try {
      const attachmentId = await uploadProofFile();
      const res = await api.submitCustomerTransfer({
        amount: Number(amount),
        proof_attachment_id: attachmentId,
        notes,
      });
      setActionSuccess(res.message);
      closeModal();
      fetchData();
    } catch (err: any) {
      setActionError(err.message || 'فشل تقديم التحويل الإلكتروني');
    } finally {
      setModalLoading(false);
    }
  };

  const handleExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setModalLoading(true);
    try {
      const attachmentId = await uploadProofFile();
      const res = await api.submitExpense({
        amount: Number(amount),
        category,
        description: notes,
        proof_attachment_id: attachmentId,
      });
      setActionSuccess(res.message);
      closeModal();
      fetchData();
    } catch (err: any) {
      setActionError(err.message || 'فشل تسجيل المصروف');
    } finally {
      setModalLoading(false);
    }
  };

  const handleSupplierPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setModalLoading(true);
    try {
      const attachmentId = await uploadProofFile();
      const res = await api.submitSupplierPayment({
        supplier_name: supplierName,
        amount: Number(amount),
        notes,
        proof_attachment_id: attachmentId,
      });
      setActionSuccess(res.message);
      closeModal();
      fetchData();
    } catch (err: any) {
      setActionError(err.message || 'فشل تسجيل دفعة المورد');
    } finally {
      setModalLoading(false);
    }
  };

  const handleMainDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setModalLoading(true);
    try {
      const attachmentId = await uploadProofFile();
      const res = await api.submitMainDeposit({
        amount: Number(amount),
        notes,
        proof_attachment_id: attachmentId,
      });
      setActionSuccess(res.message);
      closeModal();
      fetchData();
    } catch (err: any) {
      setActionError(err.message || 'فشل التوريد للخزينة الرئيسية');
    } finally {
      setModalLoading(false);
    }
  };

  const handleMainManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    setModalLoading(true);
    try {
      const res = await api.mainTreasuryManual(mainActionType, Number(amount), notes);
      setActionSuccess(res.message);
      closeModal();
      fetchData();
    } catch (err: any) {
      setActionError(err.message || 'فشل إجراء العملية على الخزينة الرئيسية');
    } finally {
      setModalLoading(false);
    }
  };

  const handleFundBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetBranchId = selectedBranchId || balances?.branchTreasuries?.[0]?.branch_id;
    if (!targetBranchId) {
      setActionError('يرجى اختيار الفرع');
      return;
    }
    setActionError(null);
    setModalLoading(true);
    try {
      const res = await api.fundBranchFromMain(Number(targetBranchId), Number(amount), notes);
      setActionSuccess(res.message);
      closeModal();
      fetchData();
    } catch (err: any) {
      setActionError(err.message || 'فشل تمويل الفرع');
    } finally {
      setModalLoading(false);
    }
  };

  const handleAttendanceCheckIn = async () => {
    setModalLoading(true);
    setActionError(null);

    let lat: number | undefined;
    let lng: number | undefined;

    if (navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } catch (e) {
        // location denied / unavailable handled gracefully by backend
      }
    }

    try {
      const res = await api.checkIn({ lat, lng });
      setActionSuccess(`${res.message} - الموقع: ${res.location}`);
      fetchData();
    } catch (err: any) {
      setActionError(err.message || 'فشل تسجيل الحضور');
    } finally {
      setModalLoading(false);
    }
  };

  const handleAttendanceCheckOut = async () => {
    setModalLoading(true);
    setActionError(null);

    let lat: number | undefined;
    let lng: number | undefined;

    if (navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } catch (e) {
        // ignore
      }
    }

    try {
      const res = await api.checkOut({ lat, lng });
      setActionSuccess(`${res.message} - الموقع: ${res.location}`);
      fetchData();
    } catch (err: any) {
      setActionError(err.message || 'فشل تسجيل الانصراف');
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Alert Messages */}
      {actionSuccess && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold text-xs flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-500" /> {actionSuccess}
          </span>
          <button onClick={() => setActionSuccess(null)} className="text-emerald-400 hover:text-white font-bold text-lg">
            ×
          </button>
        </div>
      )}

      {actionError && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 font-bold text-xs flex items-center justify-between">
          <span>⚠️ {actionError}</span>
          <button onClick={() => setActionError(null)} className="text-red-400 hover:text-white font-bold text-lg">
            ×
          </button>
        </div>
      )}

      {/* Owner / Admin Overview Cards */}
      {isOwnerOrAdmin && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="rounded-2xl p-5 bg-[#16161A] text-slate-200 border border-[#1F2937] shadow-xl relative overflow-hidden group hover:border-amber-500/40 transition">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-500">رصيد الخزينة الرئيسية</span>
              <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
                <Coins className="w-5 h-5" />
              </div>
            </div>
            <div className="text-3xl font-black tracking-tight text-white mt-2">
              {balances?.mainTreasury?.balance?.toLocaleString('ar-EG') || 0} <span className="text-xs text-amber-500 font-normal">ج.م</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">الخزينة المركزية لشركة GOLD</p>
          </div>

          <div className="rounded-2xl p-5 bg-[#16161A] text-slate-200 border border-[#1F2937] shadow-xl relative overflow-hidden group hover:border-slate-600 transition">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">إجمالي أرصدة الفروع</span>
              <div className="p-2 rounded-lg bg-slate-800 text-slate-300">
                <Building2 className="w-5 h-5" />
              </div>
            </div>
            <div className="text-3xl font-black tracking-tight text-white mt-2">
              {balances?.totalBranchBalance?.toLocaleString('ar-EG') || 0} <span className="text-xs text-slate-400 font-normal">ج.م</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">موزعة على الفروع (مسكن، الخلفاوي، المطرية)</p>
          </div>

          <div className="rounded-2xl p-5 bg-[#16161A] text-slate-200 border border-[#1F2937] shadow-xl relative overflow-hidden group hover:border-emerald-500/40 transition">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">إجمالي رأس المال والسيولة</span>
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
                <Wallet className="w-5 h-5" />
              </div>
            </div>
            <div className="text-3xl font-black tracking-tight text-emerald-400 mt-2">
              {balances?.grandTotal?.toLocaleString('ar-EG') || 0} <span className="text-xs text-slate-400 font-normal">ج.م</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">الخزينة الرئيسية + جميع خزائن الفروع</p>
          </div>
        </div>
      )}

      {/* Employee Overview Cards */}
      {user?.role === 'EMPLOYEE' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="rounded-2xl p-5 bg-[#16161A] text-slate-200 border border-[#1F2937] shadow-xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-500">رصيد خزينة فرعك ({user.branch_name})</span>
              <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
                <Building2 className="w-5 h-5" />
              </div>
            </div>
            <div className="text-3xl font-black text-white mt-2">
              {balances?.myBranchTreasury?.balance?.toLocaleString('ar-EG') || 0} <span className="text-xs text-amber-500 font-normal">ج.م</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">المتاح حالياً بخزينة الفرع</p>
          </div>

          <div className="rounded-2xl p-5 bg-[#16161A] text-slate-200 border border-[#1F2937] shadow-xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">المتاح لسحب المرتب</span>
              <div className="p-2 rounded-lg bg-slate-800 text-amber-400">
                <Wallet className="w-5 h-5" />
              </div>
            </div>
            <div className="text-3xl font-black text-amber-400 mt-2">
              {salaryInfo?.available_to_withdraw?.toLocaleString('ar-EG') || 0} <span className="text-xs text-slate-400 font-normal">ج.م</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              {salaryInfo?.second_payment_opened
                ? 'الدفعة الثانية مفتوحة (يمكنك سحب الباقي)'
                : 'الدفعة الأولى متاحة (حد أقصى 50% من الراتب)'}
            </p>
          </div>

          <div className="rounded-2xl p-5 bg-[#16161A] text-slate-200 border border-[#1F2937] shadow-xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">حالة الدفعة الثانية</span>
              <div className="p-2 rounded-lg bg-slate-800 text-blue-400">
                <Receipt className="w-5 h-5" />
              </div>
            </div>
            <div className="text-lg font-black text-white mt-2">
              {salaryInfo?.second_payment_opened ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-bold">
                  <CheckCircle2 className="w-5 h-5" /> مفتوحة من الإدارة
                </span>
              ) : (
                <span className="text-slate-500 font-bold">في انتظار فتحها من الإدارة</span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-2">إجمالي الراتب الشهري: {salaryInfo?.monthly_salary || 0} ج.م</p>
          </div>
        </div>
      )}

      {/* Quick Action Control Section */}
      <div className="rounded-2xl bg-[#16161A] border border-[#1F2937] p-6 shadow-xl space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-amber-500 flex items-center gap-2">
          <span>⚡</span> الإجراءات السريعة
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {/* Employee Buttons */}
          {user?.role === 'EMPLOYEE' && (
            <>
              <button
                onClick={() => setActiveModal('withdrawSalary')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-[#1A1A1E] hover:bg-[#24242B] border border-[#334155] text-slate-200 hover:text-white transition font-bold text-xs gap-2 cursor-pointer shadow-md"
              >
                <Wallet className="w-5 h-5 text-amber-500" />
                <span>سحب المرتب</span>
              </button>

              <button
                onClick={() => setActiveModal('customerTransfer')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-[#1A1A1E] hover:bg-[#24242B] border border-[#334155] text-slate-200 hover:text-white transition font-bold text-xs gap-2 cursor-pointer shadow-md"
              >
                <Send className="w-5 h-5 text-blue-400" />
                <span>تحويل عميل</span>
              </button>

              <button
                onClick={() => setActiveModal('expense')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-[#1A1A1E] hover:bg-[#24242B] border border-[#334155] text-slate-200 hover:text-white transition font-bold text-xs gap-2 cursor-pointer shadow-md"
              >
                <Receipt className="w-5 h-5 text-rose-400" />
                <span>مصروف</span>
              </button>

              <button
                onClick={() => setActiveModal('supplierPayment')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-[#1A1A1E] hover:bg-[#24242B] border border-[#334155] text-slate-200 hover:text-white transition font-bold text-xs gap-2 cursor-pointer shadow-md"
              >
                <ArrowUpRight className="w-5 h-5 text-purple-400" />
                <span>دفع مورد</span>
              </button>

              <button
                onClick={() => setActiveModal('mainDeposit')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-[#1A1A1E] hover:bg-[#24242B] border border-[#334155] text-slate-200 hover:text-white transition font-bold text-xs gap-2 cursor-pointer shadow-md"
              >
                <Coins className="w-5 h-5 text-emerald-400" />
                <span>توريد للخزينة الرئيسية</span>
              </button>

              <button
                onClick={() => setActiveTab('closings')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-[#1A1A1E] hover:bg-[#24242B] border border-[#334155] text-slate-200 hover:text-white transition font-bold text-xs gap-2 cursor-pointer shadow-md"
              >
                <FileCheck2 className="w-5 h-5 text-indigo-400" />
                <span>تقفيلة اليوم</span>
              </button>

              <button
                onClick={handleAttendanceCheckIn}
                disabled={modalLoading}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-[#1A1A1E] hover:bg-[#24242B] border border-[#334155] text-slate-200 hover:text-white transition font-bold text-xs gap-2 cursor-pointer shadow-md disabled:opacity-50"
              >
                <UserCheck className="w-5 h-5 text-teal-400" />
                <span>تسجيل حضور</span>
              </button>

              <button
                onClick={handleAttendanceCheckOut}
                disabled={modalLoading}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-[#1A1A1E] hover:bg-[#24242B] border border-[#334155] text-slate-200 hover:text-white transition font-bold text-xs gap-2 cursor-pointer shadow-md disabled:opacity-50"
              >
                <Clock className="w-5 h-5 text-slate-400" />
                <span>تسجيل انصراف</span>
              </button>
            </>
          )}

          {/* Owner / Admin Buttons */}
          {isOwnerOrAdmin && (
            <>
              <button
                onClick={() => setActiveModal('mainManual')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-[#1A1A1E] hover:bg-[#24242B] border border-[#334155] text-slate-200 hover:text-white transition font-bold text-xs gap-2 cursor-pointer shadow-md"
              >
                <Coins className="w-5 h-5 text-amber-500" />
                <span>إضافة/سحب الخزينة الرئيسية</span>
              </button>

              <button
                onClick={() => setActiveModal('fundBranch')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-[#1A1A1E] hover:bg-[#24242B] border border-[#334155] text-slate-200 hover:text-white transition font-bold text-xs gap-2 cursor-pointer shadow-md"
              >
                <ArrowDownLeft className="w-5 h-5 text-emerald-400" />
                <span>تمويل فرع من الخزينة</span>
              </button>

              <button
                onClick={() => setActiveTab('pending')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-[#1A1A1E] hover:bg-[#24242B] border border-[#334155] text-slate-200 hover:text-white transition font-bold text-xs gap-2 cursor-pointer shadow-md"
              >
                <CheckCircle2 className="w-5 h-5 text-red-400" />
                <span>الموافقات المعلقة</span>
              </button>

              <button
                onClick={() => setActiveTab('employees')}
                className="flex flex-col items-center justify-center p-4 rounded-xl bg-[#1A1A1E] hover:bg-[#24242B] border border-[#334155] text-slate-200 hover:text-white transition font-bold text-xs gap-2 cursor-pointer shadow-md"
              >
                <Plus className="w-5 h-5 text-blue-400" />
                <span>إدارة الموظفين</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Modals Section */}

      {/* 1. Withdraw Salary Modal */}
      {activeModal === 'withdrawSalary' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#16161A] p-6 shadow-2xl border border-[#1F2937] text-slate-200">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <Wallet className="w-5 h-5 text-amber-500" /> سحب مسحوبات راتب
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              المتاح لك حالياً للسحب: <span className="font-bold text-amber-500">{salaryInfo?.available_to_withdraw || 0} ج.م</span>
            </p>

            <form onSubmit={handleWithdrawSalary} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">المبلغ المطلوب (ج.م) *</label>
                <input
                  type="number"
                  step="0.01"
                  max={salaryInfo?.available_to_withdraw || 0}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="أدخل المبلغ..."
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات (اختياري)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="سبب السحب إن وجد..."
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {actionError && <p className="text-xs text-red-400 font-bold bg-red-500/10 border border-red-500/20 p-2.5 rounded-xl">{actionError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-white/5"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-black cursor-pointer shadow-lg shadow-amber-500/20 disabled:opacity-50"
                >
                  {modalLoading ? 'جاري التنفيذ...' : 'تأكيد الصرف'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Customer Transfer Modal */}
      {activeModal === 'customerTransfer' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#16161A] p-6 shadow-2xl border border-[#1F2937] text-slate-200">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <Send className="w-5 h-5 text-blue-400" /> تقديم تحويل عميل إلكتروني
            </h3>

            <form onSubmit={handleCustomerTransfer} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">قيمة التحويل (ج.م) *</label>
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="أدخل المبلغ..."
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">صورة إثبات التحويل (مطلوب) *</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2 text-xs text-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات التحويل (اختياري)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثال: تحويل انستا باي برقم عملية..."
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {actionError && <p className="text-xs text-red-400 font-bold bg-red-500/10 border border-red-500/20 p-2.5 rounded-xl">{actionError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-white/5"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white cursor-pointer shadow-lg disabled:opacity-50"
                >
                  {modalLoading ? 'جاري الرفع وإرسال الطلب...' : 'إرسال للمراجعة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Expense Modal */}
      {activeModal === 'expense' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#16161A] p-6 shadow-2xl border border-[#1F2937] text-slate-200">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-rose-400" /> إضافة مصروف من خزينة الفرع
            </h3>

            <form onSubmit={handleExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">تصنيف المصروف *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                >
                  <option value="نثريات">نثريات واستهلاك يومي</option>
                  <option value="صيانة ومرافق">صيانة ومرافق</option>
                  <option value="ضيافة">ضيافة ومشروبات</option>
                  <option value="شحن ونقل">شحن ونقل</option>
                  <option value="أخرى">أخرى</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">قيمة المصروف (ج.م) *</label>
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="أدخل المبلغ..."
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">صورة إثبات المصروف (مطلوب) *</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2 text-xs text-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">وصف المصروف</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="شراء أدوات نظافة، إلخ..."
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {actionError && <p className="text-xs text-red-400 font-bold bg-red-500/10 border border-red-500/20 p-2.5 rounded-xl">{actionError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-white/5"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer shadow-lg disabled:opacity-50"
                >
                  {modalLoading ? 'جاري الخصم والحفظ...' : 'تسجيل المصروف'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Supplier Payment Modal */}
      {activeModal === 'supplierPayment' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#16161A] p-6 shadow-2xl border border-[#1F2937] text-slate-200">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <ArrowUpRight className="w-5 h-5 text-purple-400" /> تقديم طلب دفع مورد
            </h3>

            <form onSubmit={handleSupplierPayment} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">اسم المورد *</label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="أدخل اسم المورد أو الشركة..."
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">قيمة الدفعة (ج.م) *</label>
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="أدخل المبلغ..."
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">صورة إثبات سداد المورد (مطلوب) *</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2 text-xs text-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات (اختياري)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="رقم الفاتورة أو ملاحظات إضافية..."
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {actionError && <p className="text-xs text-red-400 font-bold bg-red-500/10 border border-red-500/20 p-2.5 rounded-xl">{actionError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-white/5"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white cursor-pointer shadow-lg disabled:opacity-50"
                >
                  {modalLoading ? 'جاري التقديم...' : 'إرسال للمراجعة والموافقة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Main Deposit Modal */}
      {activeModal === 'mainDeposit' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#16161A] p-6 shadow-2xl border border-[#1F2937] text-slate-200">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <Coins className="w-5 h-5 text-emerald-400" /> توريد للخزينة الرئيسية
            </h3>

            <form onSubmit={handleMainDeposit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">المبلغ المورد (ج.م) *</label>
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="أدخل المبلغ..."
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">صورة إثبات التسليم/التوريد (مطلوب) *</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2 text-xs text-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات التوريد</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="تفاصيل التوريد..."
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {actionError && <p className="text-xs text-red-400 font-bold bg-red-500/10 border border-red-500/20 p-2.5 rounded-xl">{actionError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-white/5"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-lg disabled:opacity-50"
                >
                  {modalLoading ? 'جاري التقديم...' : 'إرسال طلب التوريد'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Main Manual Modal */}
      {activeModal === 'mainManual' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#16161A] p-6 shadow-2xl border border-[#1F2937] text-slate-200">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <Coins className="w-5 h-5 text-amber-500" /> إضافة أو سحب أموال - الخزينة الرئيسية
            </h3>

            <form onSubmit={handleMainManual} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">نوع العملية *</label>
                <select
                  value={mainActionType}
                  onChange={(e) => setMainActionType(e.target.value as 'ADD' | 'WITHDRAW')}
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                >
                  <option value="ADD">إضافة أموال إلى الخزينة الرئيسية</option>
                  <option value="WITHDRAW">سحب أموال من الخزينة الرئيسية</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">المبلغ (ج.م) *</label>
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="أدخل المبلغ..."
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">السبب / البيان *</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="سبب إضافة أو سحب الأموال..."
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {actionError && <p className="text-xs text-red-400 font-bold bg-red-500/10 border border-red-500/20 p-2.5 rounded-xl">{actionError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-white/5"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-black cursor-pointer shadow-lg shadow-amber-500/20 disabled:opacity-50"
                >
                  {modalLoading ? 'جاري التنفيذ...' : 'تأكيد العملية'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Fund Branch Modal */}
      {activeModal === 'fundBranch' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#16161A] p-6 shadow-2xl border border-[#1F2937] text-slate-200">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
              <ArrowDownLeft className="w-5 h-5 text-emerald-400" /> تمويل فرع من الخزينة الرئيسية
            </h3>

            <form onSubmit={handleFundBranch} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">اختر الفرع *</label>
                <select
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(Number(e.target.value))}
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                >
                  <option value="">-- حدد الفرع --</option>
                  {balances?.branchTreasuries?.map((b) => (
                    <option key={b.branch_id} value={b.branch_id}>
                      فرع {b.branch_name} (الرصيد الحالي: {b.balance} ج.م)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">مبلغ التمويل (ج.م) *</label>
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="أدخل المبلغ..."
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات (اختياري)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="سبب تمويل الفرع..."
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              {actionError && <p className="text-xs text-red-400 font-bold bg-red-500/10 border border-red-500/20 p-2.5 rounded-xl">{actionError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-white/5"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-lg disabled:opacity-50"
                >
                  {modalLoading ? 'جاري التمويل...' : 'تأكيد التمويل'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Proof Viewer Modal */}
      <ProofModal isOpen={!!proofModalUrl} onClose={() => setProofModalUrl(null)} imageUrl={proofModalUrl} />
    </div>
  );
};
