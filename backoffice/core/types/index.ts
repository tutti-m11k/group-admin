// Domain types for the Group Admin Backoffice, mirroring the PostgreSQL schema and
// REST contract defined in backoffice_specification.md.

export type BackofficeRole = "SUPER_ADMIN" | "SUPPORT_AGENT" | "FINANCE";

export interface BackofficeUser {
  id: string;
  email: string;
  name: string;
  role: BackofficeRole;
}

// --- Moduł I: Tenants & Billing ---------------------------------------------

export type TenantStatus = "TRIAL" | "ACTIVE" | "SUSPENDED" | "CANCELLED";

export interface TenantContract {
  id: string;
  tenant_id: string;
  file_key: string;
  file_url: string;
  filename: string;
  uploaded_by_user_id?: number | null;
  uploaded_at: string;
}

export type PaymentScheduleStatus = "PENDING" | "PAID" | "OVERDUE";

export interface TenantPaymentScheduleEntry {
  id: string;
  tenant_id: string;
  due_date: string;
  amount: number;
  currency: string;
  status: PaymentScheduleStatus;
  note?: string | null;
  series_id?: string | null;
  paid_at?: string | null;
  days_overdue?: number;
  created_at: string;
}

// --- Szablony i wydane dokumenty (kontrakt D) ----------------------------------

export type DocumentKind = "b2b_service" | "performer_engagement";

export interface DocumentVariableSpec {
  label?: string | null;
  required: boolean;
}

export interface DocumentTemplate {
  id: string;
  family_id: string;
  version: number;
  is_current: boolean;
  scope: "platform" | "organization";
  organization_id?: string | null;
  kind: DocumentKind;
  name: string;
  body_markdown: string;
  variables_schema: Record<string, DocumentVariableSpec>;
  variables: string[];
  is_active: boolean;
  sent_count: number;
  created_at: string;
  updated_at: string;
  created_new_version?: boolean;
}

export interface DocumentVariableCatalogEntry {
  key: string;
  label: string;
  source: string;
}

export interface TemplatePreviewResult {
  body_html: string;
  missing: string[];
  variables: string[];
  invalid: string[];
}

export type IssuedDocumentStatus = "draft" | "sent" | "viewed" | "accepted" | "rejected" | "expired";

export interface ContractTerms {
  start_date: string;
  monthly_fee?: number | null;
  currency: string;
  payment_term_days: number;
  notice_period_days: number;
}

export interface IssuedDocument {
  id: string;
  tenant_id?: string | null;
  template_id?: string | null;
  template_version?: number | null;
  kind: DocumentKind;
  title: string;
  status: IssuedDocumentStatus;
  revoked_at?: string | null;
  recipient_name: string;
  recipient_email: string;
  content_hash: string;
  contract_terms?: ContractTerms | null;
  created_at: string;
  sent_at?: string | null;
  viewed_at?: string | null;
  expires_at?: string | null;
  accepted_at?: string | null;
  accepted_by_name?: string | null;
  accepted_by_position?: string | null;
  accepted_by_ip?: string | null;
  rejected_at?: string | null;
  rejection_reason?: string | null;
  pdf_available: boolean;
  body_html?: string;
}

export interface DocumentPrefillVariable {
  key: string;
  label: string;
  source: string;
  value: string;
  required: boolean;
  editable: boolean;
}

export interface DocumentPrefill {
  template: DocumentTemplate;
  contract: ContractTerms;
  recipient: { name: string; email?: string | null };
  variables: DocumentPrefillVariable[];
}

export interface DocumentDraftPayload {
  template_id: number;
  contract: ContractTerms;
  overrides: Record<string, string>;
}

export interface DocumentPreviewResult {
  title: string;
  body_html: string;
  content_hash: string;
  missing: string[];
}

export interface IssueDocumentResult {
  document: IssuedDocument;
  access_url: string | null;
}

export type PaymentScheduleFrequency = "monthly" | "quarterly" | "semiannual" | "yearly";

export interface PaymentScheduleGeneratePayload {
  start_date: string;
  frequency: PaymentScheduleFrequency;
  count?: number;
  end_date?: string;
  amount?: number;
  currency?: string;
  day_of_month?: number | "last";
  note_template?: string;
  dry_run: boolean;
  replace_future_pending: boolean;
}

export interface PaymentScheduleGeneratedItem {
  id?: string;
  due_date: string;
  amount: number;
  currency: string;
  note?: string | null;
  period: string;
  in_past: boolean;
}

export interface PaymentScheduleGenerateResult {
  dry_run: boolean;
  series_id: string | null;
  count: number;
  total: number;
  currency: string;
  past_count: number;
  replaced_count: number;
  future_pending_count: number;
  items: PaymentScheduleGeneratedItem[];
}

// The real, cross-tenant registry — served by Backoffice's own dedicated control-plane
// backend (see api-proxy.ts's path split), not any one tenant's own DB.
export interface Tenant {
  id: string;
  name: string;
  domain: string;
  infra_name: string;
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  notes?: string | null;
  status: TenantStatus;
  monthly_fee_pln?: number | null;
  ai_credit_margin_pct?: number | null;
  rate_notes?: string | null;
  legal_name?: string | null;
  tax_id?: string | null;
  address_line?: string | null;
  postal_code?: string | null;
  city?: string | null;
  trial_ends_at?: string | null;
  contracts?: TenantContract[];
  created_at: string;
  updated_at?: string;
}

// One row of the multi-tenant "Salda kredytów" dial (GET /backoffice/tenants/credits) — fanned
// out server-side from each real tenant's own /ai/credits, so a single unreachable tenant
// surfaces as `error` on its own row instead of failing the whole list.
export interface TenantCreditsBalance {
  tenant_id: string;
  tenant_name: string;
  domain: string;
  allocated_credits?: number;
  used_credits?: number;
  available_credits?: number;
  monthly_limit_pln?: number;
  auto_renew?: boolean;
  error?: string;
}

// --- Moduł II: AI Credits Engine --------------------------------------------

export type GeminiModelName =
  | "gemini-2.5-flash"
  | "gemini-3.5-flash"
  | "gemini-3.1-pro-preview";

export const GEMINI_MODEL_CREDIT_COST: Record<GeminiModelName, number> = {
  "gemini-2.5-flash": 1,
  "gemini-3.5-flash": 2,
  "gemini-3.1-pro-preview": 5,
};

export const GEMINI_MODEL_LABEL: Record<GeminiModelName, string> = {
  "gemini-2.5-flash": "Gemini 2.5 Flash (Szybki)",
  "gemini-3.5-flash": "Gemini 3.5 Flash (Zrównoważony)",
  "gemini-3.1-pro-preview": "Gemini 3.1 Pro (Copywriter Premium)",
};

export type CreditTopupStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface CreditTopupRequest {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  requested_credits: number;
  price_pln: number;
  status: CreditTopupStatus;
  merchant_notes?: string | null;
  admin_notes?: string | null;
  resolved_by_user_id?: number | null;
  created_at: string;
  resolved_at?: string | null;
}

export interface AiUsageLog {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  user_id: number;
  model_name: GeminiModelName;
  action_type: string;
  prompt_tokens: number;
  candidate_tokens: number;
  credits_deducted: number;
  cost_usd: number;
  cost_pln: number;
  created_at: string;
}

// --- Moduł III: Support & Ticketing -----------------------------------------

export type TicketCategory = "BILLING" | "AI_ENGINE" | "EVENTS" | "NOTIFICATIONS" | "INTEGRATIONS" | "OTHER";
export type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

export interface SupportTicket {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  subject: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  assigned_to_user_id?: number | null;
  assigned_to_name?: string | null;
  created_at: string;
  updated_at: string;
  message_count?: number;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  sender_type: "MERCHANT" | "SUPERADMIN";
  sender_id: number;
  sender_name?: string;
  message: string;
  attachments: { url: string; name: string }[];
  created_at: string;
}

// --- Moduł IV: Announcements & Broadcasts -----------------------------------

export type AnnouncementTarget = "ALL" | "PRO_ONLY" | "SPECIFIC";
export type AnnouncementLevel = "INFO" | "WARNING" | "CRITICAL";

export interface SystemAnnouncement {
  id: string;
  title: string;
  content: string;
  target_tenant_type: AnnouncementTarget;
  target_tenant_ids?: string[];
  is_active: boolean;
  banner_level: AnnouncementLevel;
  created_at: string;
}

// --- Moduł V: Dashboard & System Health -------------------------------------

// Matches GET /api/backoffice/dashboard/stats's actual response — not the spec's field
// names (gmv_change_pct, subscription/ai_margin_revenue_pln, urgent_tickets never
// existed on the backend; verified live against QA on 2026-08-28).
export interface DashboardStats {
  global_gmv_pln: number;
  total_merchants: number;
  active_merchants: number;
  total_ai_credits_used: number;
  total_ai_cost_pln: number;
  pending_topup_requests: number;
  open_tickets: number;
  queued_push_deliveries: number;
  failed_push_deliveries: number;
  system_status: string;
}

export type ServiceStatus = "OPERATIONAL" | "DEGRADED" | "DOWN" | "NOT_MONITORED";

export interface SystemHealthCheck {
  service: string;
  status: ServiceStatus;
  latency_ms?: number;
  configured?: boolean;
  queued?: number;
  failed?: number;
  skipped?: number;
  checked_at?: string;
}

export interface PushDelivery {
  id: number;
  notification_id: number;
  user_id: number;
  title: string;
  body: string;
  kind: string;
  status: "queued" | "retry" | "failed" | "skipped" | "sent";
  attempt_count: number;
  error?: string | null;
  last_attempt_at?: string | null;
  next_attempt_at?: string | null;
  sent_at?: string | null;
  created_at: string;
}

export interface ErrorRatePoint {
  timestamp: string;
  count_4xx: number;
  count_5xx: number;
}

// --- Moduł VI: RBAC & Audit Trail -------------------------------------------

export interface AuditLogEntry {
  id: string;
  actor_user_id: number;
  actor_name: string;
  action: string;
  tenant_id?: string | null;
  tenant_name?: string | null;
  details?: string | null;
  created_at: string;
}

export interface BackofficeTeamMember {
  id: string;
  email: string;
  name: string;
  role: BackofficeRole;
  is_active: boolean;
  created_at: string;
  last_login_at?: string | null;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}
