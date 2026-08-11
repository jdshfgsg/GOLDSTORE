import { Clock, MapPin, UserCheck, Edit3 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { AttendanceRecord } from '../types';

export const AttendancePage: React.FC = () => {
  const { user } = useAuth();
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Correction Modal
  const [correctingRec, setCorrectingRec] = useState<AttendanceRecord | null>(null);
  const [checkInTime, setCheckInTime] = useState('');
  const [checkOutTime, setCheckOutTime] = useState('');
  const [reason, setReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const isOwnerOrAdmin = user?.role === 'OWNER' || user?.role === 'ADMIN';

  const fetchAttendance = async () => {
    setLoading(true);
    try {
      const res = await api.getAttendance({});
      setAttendance(res.attendance || []);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'فشل جلب سجلات الحضور' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendance();
  }, []);

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctingRec || !reason) return;
    setActionLoading(true);
    setMessage(null);
    try {
      const res = await api.correctAttendance(correctingRec.id, checkInTime, checkOutTime, reason);
      setMessage({ type: 'success', text: res.message });
      setCorrectingRec(null);
      setReason('');
      fetchAttendance();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'فشل تعديل سجل الحضور' });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="bg-[#16161A] p-6 rounded-2xl border border-[#1F2937] shadow-xl">
        <h2 className="text-lg font-black text-white flex items-center gap-2">
          <Clock className="w-5 h-5 text-amber-500" /> تسجيل الحضور والانصراف (GPS Location)
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          تسجيل حضور وانصراف الموظفين مع التقاط إحداثيات الموقع الجغرافي دقيقاً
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

      {/* Attendance Log Table */}
      <div className="bg-[#16161A] rounded-2xl border border-[#1F2937] shadow-xl p-6 overflow-hidden">
        <h3 className="text-sm font-bold text-white mb-4">سجل الحضور اليومي</h3>

        {loading ? (
          <p className="text-xs text-slate-400 text-center py-6">جاري تحميل سجل الحضور...</p>
        ) : attendance.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">لا توجد سجلات حضورحتى الآن</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#1A1A1E] text-slate-400 border-b border-[#1F2937]">
                <tr>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">الموظف</th>
                  <th className="p-3">الفرع</th>
                  <th className="p-3">وقت الحضور</th>
                  <th className="p-3">موقع الحضور</th>
                  <th className="p-3">وقت الانصراف</th>
                  <th className="p-3">ملاحظات والتعديل</th>
                  {isOwnerOrAdmin && <th className="p-3 text-center">الإجراء</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]">
                {attendance.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#1A1A1E]/60 transition">
                    <td className="p-3 font-mono font-bold text-slate-200">{rec.date}</td>
                    <td className="p-3 font-bold text-slate-200">{rec.employee_name}</td>
                    <td className="p-3 text-slate-300">فرع {rec.branch_name}</td>
                    <td className="p-3 font-mono text-emerald-400 font-bold">
                      {new Date(rec.check_in_time).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="p-3 text-slate-400 font-mono text-[11px]">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-amber-500" />
                        {rec.check_in_location_name || 'Location unavailable'}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-slate-300 font-bold">
                      {rec.check_out_time
                        ? new Date(rec.check_out_time).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
                        : 'لم يسجل الانصراف'}
                    </td>
                    <td className="p-3 text-slate-500">{rec.notes || '-'}</td>
                    {isOwnerOrAdmin && (
                      <td className="p-3 text-center">
                        <button
                          onClick={() => {
                            setCorrectingRec(rec);
                            setCheckInTime(rec.check_in_time);
                            setCheckOutTime(rec.check_out_time || '');
                          }}
                          className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 transition cursor-pointer"
                          title="تعديل إداري"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Admin Correction Modal */}
      {correctingRec && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl bg-[#16161A] p-6 shadow-2xl border border-[#1F2937] text-slate-200">
            <h3 className="text-sm font-bold text-white mb-4">
              تعديل سجل حضور الموظف ({correctingRec.employee_name})
            </h3>

            <form onSubmit={handleCorrectionSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">وقت الحضور *</label>
                <input
                  type="datetime-local"
                  value={checkInTime ? checkInTime.slice(0, 16) : ''}
                  onChange={(e) => setCheckInTime(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">وقت الانصراف (اختياري)</label>
                <input
                  type="datetime-local"
                  value={checkOutTime ? checkOutTime.slice(0, 16) : ''}
                  onChange={(e) => setCheckOutTime(e.target.value)}
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">سبب التعديل الإداري *</label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="سبب التصحيح..."
                  required
                  className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCorrectingRec(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-white/5"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-black disabled:opacity-50"
                >
                  {actionLoading ? 'جاري الحفظ...' : 'حفظ التعديل'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
