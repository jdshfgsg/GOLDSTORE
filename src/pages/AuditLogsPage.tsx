import { ShieldAlert, Search, RefreshCw, FileText } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { AuditLogItem } from '../types';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await api.getAuditLogs({
        search: search || undefined,
        action: action || undefined,
        limit: 100,
      });
      setLogs(res.logs || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [action]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs();
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#16161A] p-6 rounded-2xl border border-[#1F2937] shadow-xl">
        <div>
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-500" /> سجل تدقيق وأمان النظام (Audit Logs)
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            سجل غير قابل للتعديل لتتبع جميع العمليات المالية والتعديلات الإدارية بالنظام
          </p>
        </div>

        <button
          onClick={fetchLogs}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 font-bold text-xs border border-amber-500/20 transition cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث السجل</span>
        </button>
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSearchSubmit} className="bg-[#16161A] p-4 rounded-2xl border border-[#1F2937] shadow-xl flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="البحث باسم المستخدم، تفاصيل الحركة..."
            className="w-full rounded-xl border border-[#334155] bg-[#1A1A1E] p-2.5 pr-10 text-xs text-white focus:border-amber-500 focus:outline-none"
          />
          <Search className="absolute right-3 top-3 w-4 h-4 text-slate-400" />
        </div>

        <button
          type="submit"
          className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs transition cursor-pointer"
        >
          بحث
        </button>
      </form>

      {/* Table */}
      <div className="bg-[#16161A] rounded-2xl border border-[#1F2937] shadow-xl overflow-hidden p-6">
        {loading ? (
          <p className="text-xs text-slate-400 text-center py-6">جاري تحميل سجل التدقيق...</p>
        ) : logs.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">لا توجد سجلات تدقيق مطابقة</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#1A1A1E] text-slate-400 border-b border-[#1F2937]">
                <tr>
                  <th className="p-3">#</th>
                  <th className="p-3">المستخدم</th>
                  <th className="p-3">نوع الإجراء</th>
                  <th className="p-3">الكيان</th>
                  <th className="p-3">التفاصيل الكاملة</th>
                  <th className="p-3">عنوان IP</th>
                  <th className="p-3">التاريخ والوقت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937] font-mono">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-[#1A1A1E]/60 transition">
                    <td className="p-3 text-slate-500">{l.id}</td>
                    <td className="p-3 font-bold text-amber-500">@{l.username || 'السيستم'}</td>
                    <td className="p-3 font-bold text-slate-200">{l.action}</td>
                    <td className="p-3 text-slate-400">{l.entity}</td>
                    <td className="p-3 font-sans text-slate-300 max-w-md">{l.details}</td>
                    <td className="p-3 text-slate-500 text-[11px]">{l.ip_address || '-'}</td>
                    <td className="p-3 text-slate-500 text-[11px]">
                      {new Date(l.created_at).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'medium' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
