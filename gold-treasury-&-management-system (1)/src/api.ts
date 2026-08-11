import {
  AttendanceRecord,
  AuditLogItem,
  DailyClosing,
  NotificationItem,
  PendingCounts,
  SalaryInfo,
  Transaction,
  TreasuryBalancesResponse,
  User,
} from './types';

let authToken = localStorage.getItem('gold_auth_token') || '';

export function setApiToken(token: string) {
  authToken = token;
  if (token) {
    localStorage.setItem('gold_auth_token', token);
  } else {
    localStorage.removeItem('gold_auth_token');
  }
}

export function getApiToken(): string {
  return authToken;
}

async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(endpoint, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || 'حدث خطأ غير متوقع في الخادم');
  }

  return data as T;
}

export const api = {
  // Auth
  login: (username: string, password: string) =>
    fetchApi<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  getMe: () => fetchApi<{ user: User }>('/api/auth/me'),

  changePassword: (current_password: string, new_password: string) =>
    fetchApi<{ message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password, new_password }),
    }),

  // File upload
  uploadProof: async (file: File) => {
    const formData = new FormData();
    formData.append('proof', file);
    return fetchApi<{ message: string; attachment_id: number; filename: string; url: string }>('/api/uploads/proof', {
      method: 'POST',
      body: formData,
    });
  },

  // Treasury
  getTreasuryBalances: () => fetchApi<TreasuryBalancesResponse>('/api/treasury/balances'),

  mainTreasuryManual: (action_type: 'ADD' | 'WITHDRAW', amount: number, reason: string) =>
    fetchApi<{ message: string; reference_number: string; new_balance: number }>('/api/treasury/main/manual', {
      method: 'POST',
      body: JSON.stringify({ action_type, amount, reason }),
    }),

  fundBranchFromMain: (branch_id: number, amount: number, note?: string) =>
    fetchApi<{ message: string; reference_number: string; main_balance: number; branch_balance: number }>('/api/treasury/branch/fund', {
      method: 'POST',
      body: JSON.stringify({ branch_id, amount, note }),
    }),

  withdrawFromBranchToMain: (branch_id: number, amount: number, note?: string) =>
    fetchApi<{ message: string; reference_number: string; main_balance: number; branch_balance: number }>('/api/treasury/branch/withdraw', {
      method: 'POST',
      body: JSON.stringify({ branch_id, amount, note }),
    }),

  // Employees & Salaries
  getEmployees: () => fetchApi<{ employees: User[] }>('/api/employees'),

  getEmployeeSalary: (id: number) => fetchApi<{ salaryInfo: SalaryInfo }>(`/api/employees/${id}/salary`),

  createEmployee: (userData: { username: string; password: string; full_name: string; role: string; branch_id?: number; phone?: string; monthly_salary?: number }) =>
    fetchApi<{ message: string; user_id: number }>('/api/employees', {
      method: 'POST',
      body: JSON.stringify(userData),
    }),

  openSecondPayment: (employeeId: number) =>
    fetchApi<{ message: string; salaryInfo: SalaryInfo }>(`/api/employees/${employeeId}/open-second-payment`, {
      method: 'POST',
    }),

  withdrawSalary: (amount: number, note?: string, employee_id?: number) =>
    fetchApi<{ message: string; reference_number: string; salaryInfo: SalaryInfo; branch_balance: number }>('/api/employees/withdraw-salary', {
      method: 'POST',
      body: JSON.stringify({ amount, note, employee_id }),
    }),

  // Transactions
  submitCustomerTransfer: (data: { amount: number; proof_attachment_id: number; notes?: string; branch_id?: number }) =>
    fetchApi<{ message: string; reference_number: string; status: string }>('/api/transactions/customer-transfer', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  submitExpense: (data: { amount: number; category: string; description?: string; proof_attachment_id: number; branch_id?: number }) =>
    fetchApi<{ message: string; reference_number: string; branch_balance: number }>('/api/transactions/expense', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  submitSupplierPayment: (data: { supplier_name: string; amount: number; notes?: string; proof_attachment_id: number; branch_id?: number }) =>
    fetchApi<{ message: string; reference_number: string; status: string }>('/api/transactions/supplier-payment', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  submitIncomingMoney: (data: { source_name: string; amount: number; notes?: string; proof_attachment_id?: number; branch_id?: number }) =>
    fetchApi<{ message: string; reference_number: string; branch_balance: number }>('/api/transactions/incoming-money', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  submitMainDeposit: (data: { amount: number; notes?: string; proof_attachment_id: number; branch_id?: number }) =>
    fetchApi<{ message: string; reference_number: string; status: string }>('/api/transactions/main-deposit', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getPendingTransactions: () => fetchApi<{ pendingTransactions: Transaction[]; count: number }>('/api/transactions/pending'),

  approveTransaction: (id: number) =>
    fetchApi<{ message: string }>(`/api/transactions/${id}/approve`, {
      method: 'POST',
    }),

  rejectTransaction: (id: number, rejection_reason: string) =>
    fetchApi<{ message: string }>(`/api/transactions/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ rejection_reason }),
    }),

  getTransactionHistory: (params: { branch_id?: number; type?: string; status?: string; start_date?: string; end_date?: string; search?: string; page?: number; limit?: number }) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        query.append(key, String(val));
      }
    });
    return fetchApi<{ transactions: Transaction[]; pagination: { total: number; page: number; limit: number; total_pages: number } }>(`/api/transactions/history?${query.toString()}`);
  },

  reverseTransaction: (id: number, reason: string) =>
    fetchApi<{ message: string; reversal_reference: string }>(`/api/transactions/${id}/reverse`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // Daily Closings
  getClosingPreview: (branch_id?: number, date?: string) => {
    const query = new URLSearchParams();
    if (branch_id) query.append('branch_id', String(branch_id));
    if (date) query.append('date', date);
    return fetchApi<{ preview: any }>(`/api/closings/calculate-preview?${query.toString()}`);
  },

  submitDailyClosing: (cash_drawer_total: number, note?: string, branch_id?: number, date?: string) =>
    fetchApi<{ message: string; reference_number: string; closing: DailyClosing }>('/api/closings', {
      method: 'POST',
      body: JSON.stringify({ cash_drawer_total, note, branch_id, date }),
    }),

  getClosings: (params: { branch_id?: number; start_date?: string; end_date?: string }) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') query.append(key, String(val));
    });
    return fetchApi<{ closings: DailyClosing[] }>(`/api/closings?${query.toString()}`);
  },

  reviewClosing: (id: number, review_note?: string) =>
    fetchApi<{ message: string }>(`/api/closings/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ review_note }),
    }),

  // Attendance
  checkIn: (data: { lat?: number; lng?: number; location_name?: string; notes?: string; branch_id?: number }) =>
    fetchApi<{ message: string; check_in_time: string; location: string }>('/api/attendance/check-in', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  checkOut: (data: { lat?: number; lng?: number; location_name?: string; notes?: string }) =>
    fetchApi<{ message: string; check_out_time: string; location: string }>('/api/attendance/check-out', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getAttendance: (params: { branch_id?: number; employee_id?: number; start_date?: string; end_date?: string }) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') query.append(key, String(val));
    });
    return fetchApi<{ attendance: AttendanceRecord[] }>(`/api/attendance?${query.toString()}`);
  },

  correctAttendance: (attendance_id: number, check_in_time?: string, check_out_time?: string, reason?: string) =>
    fetchApi<{ message: string }>('/api/attendance/correct', {
      method: 'POST',
      body: JSON.stringify({ attendance_id, check_in_time, check_out_time, reason }),
    }),

  // Notifications
  getNotifications: () =>
    fetchApi<{ notifications: NotificationItem[]; unreadCount: number; pendingCounts: PendingCounts }>('/api/notifications'),

  markNotificationsRead: (id?: number) =>
    fetchApi<{ message: string }>('/api/notifications/mark-read', {
      method: 'POST',
      body: JSON.stringify({ id }),
    }),

  // Reports
  getReportsSummary: (params: { branch_id?: number; start_date?: string; end_date?: string }) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') query.append(key, String(val));
    });
    return fetchApi<any>(`/api/reports/summary?${query.toString()}`);
  },

  // Audit Logs
  getAuditLogs: (params: { action?: string; entity?: string; user_id?: number; search?: string; limit?: number }) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') query.append(key, String(val));
    });
    return fetchApi<{ logs: AuditLogItem[] }>(`/api/audit-logs?${query.toString()}`);
  },
};
