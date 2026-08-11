export type UserRole = 'OWNER' | 'ADMIN' | 'EMPLOYEE';

export interface User {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
  branch_id: number | null;
  branch_name?: string | null;
  phone?: string | null;
  is_active: number;
  created_at?: string;
  salaryInfo?: SalaryInfo | null;
}

export interface SalaryInfo {
  employee_id: number;
  employee_name: string;
  username: string;
  role: UserRole;
  branch_id: number;
  branch_name: string;
  monthly_salary: number;
  first_payment_limit: number;
  first_payment_used: number;
  first_payment_remaining: number;
  second_payment_opened: boolean;
  second_payment_opened_at: string | null;
  second_payment_amount: number;
  second_payment_used: number;
  second_payment_remaining: number;
  available_to_withdraw: number;
  total_withdrawn: number;
  total_remaining: number;
}

export interface BranchTreasuryBalance {
  id: number;
  name: string;
  branch_id: number;
  branch_name: string;
  branch_code: string;
  balance: number;
}

export interface MainTreasuryInfo {
  id: number;
  name: string;
  balance: number;
}

export interface TreasuryBalancesResponse {
  mainTreasury?: MainTreasuryInfo | null;
  branchTreasuries?: BranchTreasuryBalance[];
  totalBranchBalance?: number;
  grandTotal?: number;
  myBranchTreasury?: {
    id: number;
    name: string;
    branch_id: number;
    branch_name: string;
    balance: number;
  };
}

export type TransactionType =
  | 'CUSTOMER_TRANSFER'
  | 'EXPENSE'
  | 'SUPPLIER_PAYMENT'
  | 'INCOMING_MONEY'
  | 'MAIN_DEPOSIT'
  | 'MAIN_FUND_BRANCH'
  | 'BRANCH_WITHDRAW_MAIN'
  | 'MAIN_MANUAL_ADD'
  | 'MAIN_MANUAL_WITHDRAW'
  | 'SALARY_WITHDRAWAL'
  | 'CORRECTION';

export type TransactionStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface Transaction {
  id: number;
  reference_number: string;
  type: TransactionType;
  amount: number;
  branch_id: number | null;
  branch_name?: string | null;
  source_treasury_id: number | null;
  destination_treasury_id: number | null;
  employee_id: number | null;
  employee_name?: string | null;
  supplier_name?: string | null;
  expense_category?: string | null;
  source_name?: string | null;
  status: TransactionStatus;
  notes?: string | null;
  proof_attachment_id?: number | null;
  proof_filename?: string | null;
  proof_url?: string | null;
  rejection_reason?: string | null;
  created_at: string;
  created_by: number;
  approved_at?: string | null;
  approved_by?: number | null;
  approver_name?: string | null;
  rejected_at?: string | null;
  rejected_by?: number | null;
  rejector_name?: string | null;
}

export interface DailyClosing {
  id: number;
  reference_number: string;
  branch_id: number;
  branch_name?: string;
  employee_id: number;
  employee_name?: string;
  date: string;
  opening_balance: number;
  cash_drawer_total: number;
  electronic_transfers_total: number;
  expenses_total: number;
  supplier_payments_total: number;
  salary_withdrawals_total: number;
  deposits_total: number;
  money_in_total: number;
  money_out_total: number;
  expected_balance: number;
  actual_closing_amount: number;
  difference: number;
  difference_type: 'BALANCED' | 'SHORTAGE' | 'SURPLUS';
  note?: string | null;
  status: 'SUBMITTED' | 'REVIEWED';
  review_note?: string | null;
  reviewed_by?: number | null;
  reviewer_name?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

export interface AttendanceRecord {
  id: number;
  employee_id: number;
  employee_name?: string;
  username?: string;
  branch_id: number;
  branch_name?: string;
  date: string;
  check_in_time: string;
  check_out_time?: string | null;
  check_in_lat?: number | null;
  check_in_lng?: number | null;
  check_in_location_name?: string | null;
  check_out_lat?: number | null;
  check_out_lng?: number | null;
  check_out_location_name?: string | null;
  notes?: string | null;
  corrected_by?: number | null;
  corrector_name?: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: number;
  user_id: number | null;
  title: string;
  message: string;
  type: string;
  related_entity_type?: string | null;
  related_entity_id?: number | null;
  is_read: number;
  created_at: string;
}

export interface PendingCounts {
  customerTransfers: number;
  supplierPayments: number;
  mainDeposits: number;
  totalPending: number;
}

export interface AuditLogItem {
  id: number;
  user_id?: number | null;
  username?: string | null;
  action: string;
  entity: string;
  entity_id?: string | null;
  details?: string | null;
  ip_address?: string | null;
  created_at: string;
}
