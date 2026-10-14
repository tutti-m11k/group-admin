import { fetchAPI } from "./client";
import type {
  AiUsageLog,
  AuditLogEntry,
  BackofficeTeamMember,
  CreditTopupRequest,
  DashboardStats,
  Paginated,
  PushDelivery,
  ServiceStatus,
  SupportMessage,
  SupportTicket,
  SystemAnnouncement,
  SystemHealthCheck,
  Tenant,
  TenantContract,
  TenantCreditsBalance,
  TenantPaymentScheduleEntry,
  TenantStatus,
  PaymentScheduleGeneratePayload,
  PaymentScheduleGenerateResult,
  DocumentTemplate,
  DocumentVariableCatalogEntry,
  DocumentVariableSpec,
  TemplatePreviewResult,
  IssuedDocument,
  DocumentPrefill,
  DocumentDraftPayload,
  DocumentPreviewResult,
  IssueDocumentResult,
} from "@/core/types";

const qs = (params: Record<string, string | number | boolean | undefined>) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") search.set(key, String(value));
  });
  const str = search.toString();
  return str ? `?${str}` : "";
};

// backoffice_router.py currently returns a bare JSON array for its list endpoints
// (tenants, ai/requests, tickets, ...) rather than the {items, total, page, page_size}
// wrapper this app's types assume — wrap every Paginated<T> fetch with this so a page
// works against either shape, instead of silently spinning forever on `res.items` being
// undefined. Drop this once the backend actually paginates.
function toPaginated<T>(data: T[] | Paginated<T>): Paginated<T> {
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page: 1, page_size: data.length || 1 };
  }
  return data;
}

// --- Moduł V: Dashboard ------------------------------------------------------

export const getDashboardStats = (): Promise<DashboardStats> => fetchAPI("/backoffice/dashboard/stats");

const HEALTH_SERVICE_LABEL: Record<string, string> = {
  database: "PostgreSQL",
  api: "API Group Admin",
  push: "Powiadomienia push",
};

// GET /api/backoffice/dashboard/health now returns a real SystemHealthCheck[] (database
// is genuinely pinged; gemini_api reflects whether the key is configured; the rest come
// back NOT_MONITORED rather than a fake "OPERATIONAL" — see backoffice_router.py).
export const getSystemHealth = (): Promise<SystemHealthCheck[]> =>
  fetchAPI("/backoffice/dashboard/health").then((data: SystemHealthCheck[]) =>
    data.map((h) => ({ ...h, service: HEALTH_SERVICE_LABEL[h.service] || h.service }))
  );

export const getPushDeliveries = (status: PushDelivery["status"] = "failed", limit = 50): Promise<PushDelivery[]> =>
  fetchAPI(`/backoffice/notifications/deliveries${qs({ status, limit })}`);

export const retryPushDelivery = (id: number): Promise<{ id: number; status: string }> =>
  fetchAPI(`/backoffice/notifications/deliveries/${id}/retry`, { method: "POST" });

export const retryAllFailedPushDeliveries = (): Promise<{ requeued: number }> =>
  fetchAPI("/backoffice/notifications/deliveries/retry-failed", { method: "POST" });

// --- Moduł I: Tenants & Billing (real cross-tenant registry — served by Backoffice's own
// dedicated control-plane backend, see api-proxy.ts's path split) --------------

export const getTenants = (params: {
  search?: string;
  status?: TenantStatus;
  page?: number;
  page_size?: number;
} = {}): Promise<Paginated<Tenant>> => fetchAPI(`/backoffice/tenants${qs(params)}`).then(toPaginated<Tenant>);

export const getTenant = (id: string): Promise<Tenant> => fetchAPI(`/backoffice/tenants/${id}`);

export const createTenant = (payload: {
  name: string;
  domain: string;
  infra_name: string;
  contact_name?: string;
  contact_email?: string;
  contact_phone?: string;
  notes?: string;
}): Promise<Tenant> =>
  fetchAPI(`/backoffice/tenants`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateTenant = (id: string, payload: Partial<Tenant>): Promise<Tenant> =>
  fetchAPI(`/backoffice/tenants/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const updateTenantStatus = (id: string, status: TenantStatus): Promise<Tenant> =>
  updateTenant(id, { status });

export const uploadTenantContract = (id: string, file: File): Promise<TenantContract> => {
  const formData = new FormData();
  formData.append("file", file);
  return fetchAPI(`/backoffice/tenants/${id}/contract`, {
    method: "POST",
    body: formData,
  });
};

export const getTenantPaymentSchedule = (id: string): Promise<TenantPaymentScheduleEntry[]> =>
  fetchAPI(`/backoffice/tenants/${id}/payment-schedule`);

export const createPaymentScheduleEntry = (
  id: string,
  payload: { due_date: string; amount: number; currency?: string; note?: string }
): Promise<TenantPaymentScheduleEntry> =>
  fetchAPI(`/backoffice/tenants/${id}/payment-schedule`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updatePaymentScheduleEntry = (
  id: string,
  entryId: string,
  payload: Partial<TenantPaymentScheduleEntry>
): Promise<TenantPaymentScheduleEntry> =>
  fetchAPI(`/backoffice/tenants/${id}/payment-schedule/${entryId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const generatePaymentSchedule = (
  id: string,
  payload: PaymentScheduleGeneratePayload
): Promise<PaymentScheduleGenerateResult> =>
  fetchAPI(`/backoffice/tenants/${id}/payment-schedule/generate`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const deletePaymentScheduleSeries = (
  id: string,
  seriesId: string
): Promise<{ series_id: string; deleted: number; kept: number }> =>
  fetchAPI(`/backoffice/tenants/${id}/payment-schedule/series/${seriesId}`, { method: "DELETE" });

// --- Szablony umów i wydane dokumenty ---------------------------------------

export const getDocumentTemplates = (): Promise<DocumentTemplate[]> => fetchAPI(`/backoffice/document-templates`);

export const getDocumentTemplate = (id: string): Promise<DocumentTemplate> => fetchAPI(`/backoffice/document-templates/${id}`);

export const getDocumentTemplateVersions = (id: string): Promise<DocumentTemplate[]> =>
  fetchAPI(`/backoffice/document-templates/${id}/versions`);

export const getDocumentVariableCatalog = (kind = "b2b_service"): Promise<DocumentVariableCatalogEntry[]> =>
  fetchAPI(`/backoffice/document-templates/variables${qs({ kind })}`);

export const createDocumentTemplate = (payload: {
  name: string;
  body_markdown: string;
  kind?: string;
  variables_schema?: Record<string, DocumentVariableSpec>;
}): Promise<DocumentTemplate> =>
  fetchAPI(`/backoffice/document-templates`, { method: "POST", body: JSON.stringify(payload) });

export const updateDocumentTemplate = (
  id: string,
  payload: Partial<Pick<DocumentTemplate, "name" | "body_markdown" | "variables_schema" | "is_active">>
): Promise<DocumentTemplate> =>
  fetchAPI(`/backoffice/document-templates/${id}`, { method: "PUT", body: JSON.stringify(payload) });

export const previewDocumentTemplate = (payload: {
  body_markdown: string;
  variables_schema?: Record<string, DocumentVariableSpec>;
  tenant_id?: number;
}): Promise<TemplatePreviewResult> =>
  fetchAPI(`/backoffice/document-templates/preview`, { method: "POST", body: JSON.stringify(payload) });

export const getTenantDocuments = (tenantId: string): Promise<IssuedDocument[]> =>
  fetchAPI(`/backoffice/tenants/${tenantId}/documents`);

export const getTenantDocumentPrefill = (tenantId: string, templateId: string): Promise<DocumentPrefill> =>
  fetchAPI(`/backoffice/tenants/${tenantId}/documents/prefill${qs({ template_id: templateId })}`);

export const previewTenantDocument = (tenantId: string, payload: DocumentDraftPayload): Promise<DocumentPreviewResult> =>
  fetchAPI(`/backoffice/tenants/${tenantId}/documents/preview`, { method: "POST", body: JSON.stringify(payload) });

export const issueTenantDocument = (
  tenantId: string,
  payload: DocumentDraftPayload & { recipient_name?: string; recipient_email?: string; send: boolean }
): Promise<IssueDocumentResult> =>
  fetchAPI(`/backoffice/tenants/${tenantId}/documents`, { method: "POST", body: JSON.stringify(payload) });

export const resendDocument = (documentId: string): Promise<IssueDocumentResult> =>
  fetchAPI(`/backoffice/documents/${documentId}/send`, { method: "POST" });

export const revokeDocument = (documentId: string): Promise<IssuedDocument> =>
  fetchAPI(`/backoffice/documents/${documentId}/revoke`, { method: "POST" });

export const documentPdfUrl = (documentId: string) => `/api/backoffice/documents/${documentId}/pdf`;

// Multi-tenant "Salda kredytów" dial — fanned out server-side across every registered tenant's
// own backend (see backend/shop/routers/platform_credits_router.py).
export const getTenantsCredits = (): Promise<TenantCreditsBalance[]> => fetchAPI(`/backoffice/tenants/credits`);

export const grantTenantCredits = (id: string, amount: number, note?: string): Promise<TenantCreditsBalance> =>
  fetchAPI(`/backoffice/tenants/${id}/credits/grant`, {
    method: "POST",
    body: JSON.stringify({ amount, note }),
  });

// --- Moduł II: AI Credits ------------------------------------------------------

export const getCreditTopupRequests = (params: { status?: string; page?: number; page_size?: number } = {}): Promise<Paginated<CreditTopupRequest>> =>
  fetchAPI(`/backoffice/ai/requests${qs(params)}`).then(toPaginated<CreditTopupRequest>);

export const approveCreditTopupRequest = (id: string, adminNotes?: string): Promise<CreditTopupRequest> =>
  fetchAPI(`/backoffice/ai/requests/${id}/approve`, {
    method: "POST",
    body: JSON.stringify({ admin_notes: adminNotes }),
  });

export const rejectCreditTopupRequest = (id: string, adminNotes: string): Promise<CreditTopupRequest> =>
  fetchAPI(`/backoffice/ai/requests/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({ admin_notes: adminNotes }),
  });

export const getAiUsageLogs = (params: {
  tenant_id?: string;
  model_name?: string;
  page?: number;
  page_size?: number;
} = {}): Promise<Paginated<AiUsageLog>> => fetchAPI(`/backoffice/ai/logs${qs(params)}`).then(toPaginated<AiUsageLog>);

// --- Moduł III: Support & Ticketing --------------------------------------------

export const getTickets = (params: {
  status?: string;
  priority?: string;
  assigned_to_user_id?: number;
  page?: number;
  page_size?: number;
} = {}): Promise<Paginated<SupportTicket>> => fetchAPI(`/backoffice/tickets${qs(params)}`).then(toPaginated<SupportTicket>);

export const getTicket = (id: string): Promise<SupportTicket> => fetchAPI(`/backoffice/tickets/${id}`);

export const getTicketMessages = (id: string): Promise<SupportMessage[]> => fetchAPI(`/backoffice/tickets/${id}/messages`);

export const replyToTicket = (id: string, message: string): Promise<SupportMessage> =>
  fetchAPI(`/backoffice/tickets/${id}/reply`, {
    method: "POST",
    body: JSON.stringify({ message }),
  });

export const updateTicketStatus = (id: string, status: string, priority?: string): Promise<SupportTicket> =>
  fetchAPI(`/backoffice/tickets/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, priority }),
  });

export const assignTicket = (id: string, userId: number): Promise<SupportTicket> =>
  fetchAPI(`/backoffice/tickets/${id}/assign`, {
    method: "PATCH",
    body: JSON.stringify({ assigned_to_user_id: userId }),
  });

// --- Moduł IV: Announcements & Broadcasts --------------------------------------

export const getAnnouncements = (): Promise<SystemAnnouncement[]> => fetchAPI(`/backoffice/announcements`);

export const createAnnouncement = (payload: Omit<SystemAnnouncement, "id" | "created_at">): Promise<SystemAnnouncement> =>
  fetchAPI(`/backoffice/announcements`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateAnnouncement = (id: string, payload: Partial<SystemAnnouncement>): Promise<SystemAnnouncement> =>
  fetchAPI(`/backoffice/announcements/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteAnnouncement = (id: string): Promise<void> =>
  fetchAPI(`/backoffice/announcements/${id}`, { method: "DELETE" });

// --- Moduł VI: RBAC & Audit Trail ----------------------------------------------

// GET /api/backoffice/team doesn't send is_active yet (verified live against QA on
// 2026-08-28) — default to true rather than showing every real account as "Nieaktywne".
export const getTeamMembers = (): Promise<BackofficeTeamMember[]> =>
  fetchAPI(`/backoffice/team`).then((members: BackofficeTeamMember[]) =>
    members.map((m) => ({ ...m, is_active: m.is_active ?? true }))
  );

// No email-sending infra exists yet (see platform_team_router.py) — the backend hands back a
// one-time temporary password for the inviting SuperAdmin to relay manually.
export const inviteTeamMember = (email: string, role: string): Promise<BackofficeTeamMember & { temporary_password: string }> =>
  fetchAPI(`/backoffice/team`, {
    method: "POST",
    body: JSON.stringify({ email, role }),
  });

export const updateTeamMemberRole = (id: string, role: string): Promise<BackofficeTeamMember> =>
  fetchAPI(`/backoffice/team/${id}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });

export const deactivateTeamMember = (id: string): Promise<void> =>
  fetchAPI(`/backoffice/team/${id}/deactivate`, { method: "POST" });

// Same one-time-temp-password pattern as inviteTeamMember — for when the invited person never
// got in (lost the message, mistyped it) and there's no email flow to resend it.
export const resetTeamMemberPassword = (id: string): Promise<BackofficeTeamMember & { temporary_password: string }> =>
  fetchAPI(`/backoffice/team/${id}/reset-password`, { method: "POST" });

export const getAuditLog = (params: { tenant_id?: string; actor_user_id?: number; page?: number; page_size?: number } = {}): Promise<Paginated<AuditLogEntry>> =>
  fetchAPI(`/backoffice/audit-log${qs(params)}`).then(toPaginated<AuditLogEntry>);
