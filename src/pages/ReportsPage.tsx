import { BarChart3, Download, FileSpreadsheet, Filter, Printer } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

export const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [branchId, setBranchId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchReports = async () => {
    setLoading(true);
    try {
      const data = await api.getReportsSummary({
        branch_id: branchId ? Number(branchId) : undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      });
      setSummary(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [branchId, startDate, endDate]);

  const exportToCSV = () => {
    if (!summary) return;

    let csvContent = 'data:text/csv;charset=utf-8,\uFEFF';
    csvContent += 'تقرير الميزانية والسيولة المالية - GOLD System\n';
    csvContent += `تاريخ التقرير,${new Date().toLocaleDateString('ar-EG')}\n\n`;

    csvContent += 'ملخص أرصدة الفروع\nالفرع,الرصيد الدفتري الحالي\n';
    summary.branchesSummary?.forEach((b: any) => {
      csvContent += `فرع ${b.branch_name},${b.balance}\n`;
    });

    csvContent += '\nمصروفات الفروع حسب التصنيف\nالتصنيف,عدد المعاملات,إجمالي المبلغ\n';
    summary.expenseCategories?.forEach((e: any) => {
      csvContent += `${e.expense_category},${e.count},${e.total_amount}\n`;
    });

    csvContent += '\nمدفوعات الموردين\nاسم المورد,عدد المعاملات,إجمالي المبلغ\n';
    summary.supplierPayments?.forEach((s: any) => {
      csvContent += `${s.supplier_name},${s.count},${s.total_amount}\n`;
    });

    csvContent += '\nمسحوبات المرتبات\nاسم الموظف,الفرع,عدد السحبات,إجمالي السحب\n';
    summary.salaryWithdrawals?.forEach((sw: any) => {
      csvContent += `${sw.employee_name},فرع ${sw.branch_name},${sw.count},${sw.total_amount}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `gold_financial_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#16161A] p-6 rounded-2xl border border-[#1F2937] shadow-xl">
        <div>
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-amber-500" /> التقارير المالية والتحليلات لميزانية GOLD
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            تحليل المصروفات ودفعات الموردين ومسحوبات المرتبات والأرصدة التراكمية
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition cursor-pointer shadow"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>تصدير CSV</span>
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1A1A1E] hover:bg-[#24242B] text-slate-200 border border-[#334155] font-bold text-xs transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      {/* Date & Branch Filter */}
      <div className="bg-[#16161A] p-6 rounded-2xl border border-[#1F2937] shadow-xl grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-400 mb-1">الفرع</label>
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
          >
            <option value="">جميع الفروع</option>
            <option value="1">فرع مسكن</option>
            <option value="2">فرع الخلفاوي</option>
            <option value="3">فرع المطرية</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-400 mb-1">من تاريخ</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-400 mb-1">إلى تاريخ</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Report Sections Grid */}
      {loading ? (
        <div className="p-12 text-center text-xs font-bold text-slate-400">جاري إعداد وتحليل البيانات...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Expenses Breakdown */}
          <div className="rounded-2xl bg-[#16161A] border border-[#1F2937] p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white">المصروفات حسب التصنيف</h3>
            {summary?.expenseCategories?.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">لا توجد مصروفات مسجلة بهذه الفترة</p>
            ) : (
              <div className="space-y-2">
                {summary?.expenseCategories?.map((cat: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-[#1A1A1E] border border-[#1F2937] text-xs">
                    <span className="font-bold text-slate-200">{cat.expense_category}</span>
                    <div className="text-left font-mono">
                      <span className="font-bold text-rose-400">{cat.total_amount} ج.م</span>
                      <span className="text-[10px] text-slate-500 mr-2">({cat.count} عملية)</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Supplier Payments Breakdown */}
          <div className="rounded-2xl bg-[#16161A] border border-[#1F2937] p-6 shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-white">مدفوعات الموردين المعتمدة</h3>
            {summary?.supplierPayments?.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">لا توجد دفعات موردين بهذه الفترة</p>
            ) : (
              <div className="space-y-2">
                {summary?.supplierPayments?.map((sup: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-[#1A1A1E] border border-[#1F2937] text-xs">
                    <span className="font-bold text-purple-400">{sup.supplier_name}</span>
                    <div className="text-left font-mono">
                      <span className="font-bold text-slate-200">{sup.total_amount} ج.م</span>
                      <span className="text-[10px] text-slate-500 mr-2">({sup.count} عملية)</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Salary Withdrawals Breakdown */}
          <div className="rounded-2xl bg-[#16161A] border border-[#1F2937] p-6 shadow-xl space-y-4 md:col-span-2">
            <h3 className="text-sm font-bold text-white">مسحوبات المرتبات حسب الموظفين والفرع</h3>
            {summary?.salaryWithdrawals?.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">لا توجد مسحوبات مرتبات بهذه الفترة</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {summary?.salaryWithdrawals?.map((sw: any, i: number) => (
                  <div key={i} className="p-4 rounded-xl bg-[#1A1A1E] border border-amber-500/20 text-xs space-y-1">
                    <p className="font-bold text-amber-400">{sw.employee_name}</p>
                    <p className="text-[10px] text-slate-400">فرع {sw.branch_name}</p>
                    <p className="text-sm font-black text-amber-500 pt-1">{sw.total_amount} ج.م</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
