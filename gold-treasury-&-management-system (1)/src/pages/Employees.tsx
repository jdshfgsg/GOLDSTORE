import { CheckCircle2, Lock, Plus, ShieldCheck, UserCheck, Users, Wallet } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { SalaryInfo, User } from '../types';

export const Employees: React.FC = () => {
  const { user } = useAuth();
  const [employees, setEmployees] = useState<User[]>([]);
  const [salaryMap, setSalaryMap] = useState<Record<number, SalaryInfo>>({});
  const [loading, setLoading] = useState(true);

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // New Employee Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'EMPLOYEE' | 'ADMIN'>('EMPLOYEE');
  const [branchId, setBranchId] = useState<number>(1);
  const [monthlySalary, setMonthlySalary] = useState('5000');
  const [phone, setPhone] = useState('');
  const [modalLoading, setModalLoading] = useState(false);

  const isOwnerOrAdmin = user?.role === 'OWNER' || user?.role === 'ADMIN';

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.getEmployees();
      setEmployees(res.employees);

      // Fetch salary info for each employee
      const map: Record<number, SalaryInfo> = {};
      for (const emp of res.employees) {
        if (emp.role === 'EMPLOYEE') {
          const s = await api.getEmployeeSalary(emp.id);
          map[emp.id] = s.salaryInfo;
        }
      }
      setSalaryMap(map);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'فشل جلب قائمة الموظفين' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenSecondPayment = async (empId: number, empName: string) => {
    setMessage(null);
    try {
      const res = await api.openSecondPayment(empId);
      setMessage({ type: 'success', text: `تم فتح الدفعة الثانية للموظف (${empName}) بنجاح!` });
      fetchData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'فشل فتح الدفعة الثانية' });
    }
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalLoading(true);
    setMessage(null);
    try {
      const res = await api.createEmployee({
        username,
        password,
        full_name: fullName,
        role,
        branch_id: branchId,
        phone,
        monthly_salary: Number(monthlySalary),
      });
      setMessage({ type: 'success', text: res.message });
      setAddModalOpen(false);
      setUsername('');
      setPassword('');
      setFullName('');
      fetchData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'فشل إنشاء حساب الموظف' });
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
            <Users className="w-6 h-6 text-amber-600" /> إدارة الموظفين وصرف المرتبات
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            متابعة حدود صرف الراتب (50% الدفعة الأولى) والتحكم في فتح الدفعة الثانية
          </p>
        </div>

        {isOwnerOrAdmin && (
          <button
            onClick={() => setAddModalOpen(true)}
            className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition cursor-pointer shadow-lg self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة موظف جديد</span>
          </button>
        )}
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

      {/* Employees Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {employees.map((emp) => {
          const sal = salaryMap[emp.id];

          return (
            <div
              key={emp.id}
              className="rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-4">
                <div>
                  <h3 className="text-base font-black text-zinc-900 dark:text-zinc-100">{emp.full_name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs font-mono text-zinc-400">@{emp.username}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                      فرع {emp.branch_name || 'غير محدد'}
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 font-bold text-xs">
                  {emp.role === 'OWNER' ? '👑 المالك' : emp.role === 'ADMIN' ? '🛡️ مدير' : '👤 موظف'}
                </div>
              </div>

              {sal && (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/60 dark:border-zinc-700/60">
                    <div>
                      <span className="text-zinc-400">الراتب الشهري:</span>
                      <p className="text-sm font-black text-zinc-900 dark:text-zinc-100">{sal.monthly_salary} ج.م</p>
                    </div>
                    <div>
                      <span className="text-zinc-400">إجمالي المسحوب:</span>
                      <p className="text-sm font-black text-amber-600">{sal.total_withdrawn} ج.م</p>
                    </div>
                  </div>

                  {/* Limits progress */}
                  <div className="space-y-1.5 p-3 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/50">
                    <div className="flex items-center justify-between font-bold">
                      <span>الدفعة الأولى (حد أقصى 50%):</span>
                      <span>
                        {sal.first_payment_used} / {sal.first_payment_limit} ج.م
                      </span>
                    </div>

                    <div className="flex items-center justify-between font-bold pt-1">
                      <span>حالة الدفعة الثانية (الـ 50% المتبقية):</span>
                      <span>
                        {sal.second_payment_opened ? (
                          <span className="text-emerald-600 font-black">مفتوحة</span>
                        ) : (
                          <span className="text-zinc-500">مغلقة</span>
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Open Second Payment Button for Admin */}
                  {isOwnerOrAdmin && !sal.second_payment_opened && (
                    <button
                      onClick={() => handleOpenSecondPayment(emp.id, emp.full_name)}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition flex items-center justify-center gap-2 shadow cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>فتح الدفعة الثانية للموظف الآن</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Employee Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-zinc-900 p-6 shadow-2xl border border-zinc-200 dark:border-zinc-800">
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 mb-4">إضافة موظف جديد بالنظام</h3>

            <form onSubmit={handleAddEmployee} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">الاسم بالكامل *</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: أحمد عبد الله..."
                  required
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 p-2.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">اسم المستخدم (Login) *</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="اسم المستخدم للانتقال بالسيستم..."
                  required
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 p-2.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">كلمة المرور *</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 p-2.5 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold mb-1">الفرع *</label>
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(Number(e.target.value))}
                    className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 p-2.5 text-xs"
                  >
                    <option value={1}>فرع مسكن</option>
                    <option value={2}>فرع الخلفاوي</option>
                    <option value={3}>فرع المطرية</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">الراتب الشهري (ج.م) *</label>
                  <input
                    type="number"
                    value={monthlySalary}
                    onChange={(e) => setMonthlySalary(e.target.value)}
                    required
                    className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 p-2.5 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50"
                >
                  {modalLoading ? 'جاري الحفظ...' : 'إنشاء الموظف'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
