import { Building2, ShieldAlert, Users, Coins } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { TreasuryBalancesResponse, User } from '../types';

export const Branches: React.FC = () => {
  const [balances, setBalances] = useState<TreasuryBalancesResponse | null>(null);
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const b = await api.getTreasuryBalances();
      setBalances(b);
      const e = await api.getEmployees();
      setEmployees(e.employees);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="bg-white dark:bg-zinc-900 p-6 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-xl">
        <h2 className="text-xl font-black text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
          <Building2 className="w-6 h-6 text-amber-600" /> إدارة وسجل فروع GOLD
        </h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          الفروع المعتمدة بالنظام وخزائنها المستقلة
        </p>
      </div>

      {/* Strict Policy Banner */}
      <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center gap-3 shadow-sm">
        <ShieldAlert className="w-6 h-6 text-amber-600 shrink-0" />
        <div>
          <p className="font-black text-amber-900 dark:text-amber-100">تنبيه سياسة الأمان المالي لشركة GOLD:</p>
          <p className="font-semibold text-amber-800/90 dark:text-amber-300 mt-0.5">
            يمنع منعاً باتاً وجود أي تحويل مباشر بين فرع وفرع آخر. جميع التعاملات والسيولة المالية تمر حتماً عبر الخزينة الرئيسية المعتمدة لضمان التتبع المحاسبي الدقيق.
          </p>
        </div>
      </div>

      {/* Branch Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {balances?.branchTreasuries?.map((b) => {
          const branchEmployees = employees.filter((e) => e.branch_id === b.branch_id);

          return (
            <div
              key={b.branch_id}
              className="rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-4">
                <div>
                  <h3 className="text-base font-black text-zinc-900 dark:text-zinc-100">فرع {b.branch_name}</h3>
                  <span className="text-xs font-mono text-zinc-400">رمز الفرع: {b.branch_code}</span>
                </div>
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600">
                  <Building2 className="w-6 h-6" />
                </div>
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/60 dark:border-zinc-700/60">
                  <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">رصيد خزينة الفرع</span>
                  <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-0.5">
                    {b.balance.toLocaleString('ar-EG')} <span className="text-xs text-zinc-500 font-normal">ج.م</span>
                  </div>
                </div>

                <div>
                  <span className="text-xs font-bold text-zinc-600 dark:text-zinc-400 flex items-center gap-1.5 mb-2">
                    <Users className="w-4 h-4 text-amber-600" /> الموظفون المعينون بالفرع:
                  </span>
                  <div className="space-y-1.5">
                    {branchEmployees.length === 0 ? (
                      <span className="text-xs text-zinc-400 font-medium">لا يوجد موظفين مسجلين حالياً</span>
                    ) : (
                      branchEmployees.map((emp) => (
                        <div
                          key={emp.id}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-100/80 dark:bg-zinc-800 text-xs"
                        >
                          <span className="font-bold text-zinc-800 dark:text-zinc-200">{emp.full_name}</span>
                          <span className="text-[10px] text-zinc-400 font-mono">@{emp.username}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
