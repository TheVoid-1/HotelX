import type { PayrollComputation } from "@/lib/payroll";
import type {
  StaffAttendanceItem,
  StaffLeaveRequestItem,
  StaffRole,
} from "@/types/pms";

export interface ProfileStaff {
  id: string;
  login: string;
  full_name: string;
  role: StaffRole;
  base_salary: number;
  work_days: number;
  is_active: boolean;
  must_change_password: boolean;
  created_at: string;
  phone: string | null;
  telegram_username: string | null;
  hired_at: string | null;
  avatar_url?: string | null;
}

export interface ProfileAdjustment {
  id: string;
  adjustment_type: "bonus" | "jarima" | "avans";
  amount: number;
  reason: string;
  status: string;
  period_month: string;
  created_at: string;
}

export interface ProfilePayout {
  id: string;
  payout_type: "avans" | "oylik";
  amount: number;
  created_at: string;
  note: string | null;
}

export interface ProfileSession {
  id: string;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  user_agent: string | null;
  is_current: boolean;
}

export interface ProfileResponse {
  month: string;
  isSelf: boolean;
  viewerIsAdmin: boolean;
  staff: ProfileStaff;
  todayStatus: string;
  payroll: {
    calc: PayrollComputation;
    adjustments: ProfileAdjustment[];
    payouts: ProfilePayout[];
    isPaid: boolean;
  };
  attendance: StaffAttendanceItem[];
  leaveRequests: StaffLeaveRequestItem[];
  kpi: { label: string; value: number | string; hint?: string }[];
  recentActions: {
    id: string;
    category: string;
    action: string;
    details: string | null;
    created_at: string;
  }[];
  sessions: ProfileSession[];
}

export type Feedback = { type: "error" | "success"; text: string } | null;

export function FeedbackBanner({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  return (
    <div
      role="status"
      className="text-[11.5px] px-3 py-2 rounded-[6px] border"
      style={{
        background: feedback.type === "error" ? "var(--danger-tint)" : "var(--success-tint)",
        borderColor: feedback.type === "error" ? "var(--danger)" : "var(--success)",
        color: feedback.type === "error" ? "var(--danger-text)" : "var(--success-text)",
      }}
    >
      {feedback.text}
    </div>
  );
}
