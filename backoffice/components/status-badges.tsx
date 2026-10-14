import { Badge } from "@/components/ui/badge";
import type {
  AnnouncementLevel,
  CreditTopupStatus,
  IssuedDocumentStatus,
  PaymentScheduleStatus,
  ServiceStatus,
  TenantStatus,
  TicketPriority,
  TicketStatus,
} from "@/core/types";

export function TenantStatusBadge({ status }: { status: TenantStatus }) {
  const map: Record<TenantStatus, { label: string; variant: "success" | "secondary" | "destructive" | "warning" }> = {
    TRIAL: { label: "Trial", variant: "secondary" },
    ACTIVE: { label: "Aktywny", variant: "success" },
    SUSPENDED: { label: "Zawieszony", variant: "warning" },
    CANCELLED: { label: "Anulowany", variant: "destructive" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const map: Record<TicketStatus, { label: string; variant: "success" | "secondary" | "destructive" | "warning" }> = {
    OPEN: { label: "Otwarte", variant: "warning" },
    IN_PROGRESS: { label: "W trakcie", variant: "secondary" },
    RESOLVED: { label: "Rozwiązane", variant: "success" },
    CLOSED: { label: "Zamknięte", variant: "secondary" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function TicketPriorityBadge({ priority }: { priority: TicketPriority }) {
  const map: Record<TicketPriority, { label: string; variant: "success" | "secondary" | "destructive" | "warning" }> = {
    LOW: { label: "Niski", variant: "secondary" },
    MEDIUM: { label: "Średni", variant: "secondary" },
    HIGH: { label: "Wysoki", variant: "warning" },
    URGENT: { label: "Pilny", variant: "destructive" },
  };
  const cfg = map[priority];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function CreditRequestStatusBadge({ status }: { status: CreditTopupStatus }) {
  const map: Record<CreditTopupStatus, { label: string; variant: "success" | "secondary" | "destructive" | "warning" }> = {
    PENDING: { label: "Oczekuje", variant: "warning" },
    APPROVED: { label: "Zatwierdzone", variant: "success" },
    REJECTED: { label: "Odrzucone", variant: "destructive" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function AnnouncementLevelBadge({ level }: { level: AnnouncementLevel }) {
  const map: Record<AnnouncementLevel, { label: string; variant: "success" | "secondary" | "destructive" | "warning" }> = {
    INFO: { label: "Info", variant: "secondary" },
    WARNING: { label: "Ostrzeżenie", variant: "warning" },
    CRITICAL: { label: "Krytyczne", variant: "destructive" },
  };
  const cfg = map[level];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function PaymentScheduleStatusBadge({ status }: { status: PaymentScheduleStatus }) {
  const map: Record<PaymentScheduleStatus, { label: string; variant: "success" | "secondary" | "destructive" | "warning" }> = {
    PENDING: { label: "Oczekuje", variant: "secondary" },
    PAID: { label: "Opłacone", variant: "success" },
    OVERDUE: { label: "Zaległe", variant: "destructive" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function ServiceStatusBadge({ status }: { status: ServiceStatus }) {
  const map: Record<ServiceStatus, { label: string; variant: "success" | "secondary" | "destructive" | "warning" }> = {
    OPERATIONAL: { label: "Sprawny", variant: "success" },
    DEGRADED: { label: "Ograniczony", variant: "warning" },
    DOWN: { label: "Niedostępny", variant: "destructive" },
    NOT_MONITORED: { label: "Brak monitoringu", variant: "secondary" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function IssuedDocumentStatusBadge({ status, revoked }: { status: IssuedDocumentStatus; revoked?: boolean }) {
  const map: Record<IssuedDocumentStatus, { label: string; variant: "success" | "secondary" | "destructive" | "warning" | "outline" }> = {
    draft: { label: "Szkic", variant: "outline" },
    sent: { label: "Wysłany", variant: "secondary" },
    viewed: { label: "Link otwarty", variant: "warning" },
    accepted: { label: "Zaakceptowany", variant: "success" },
    rejected: { label: "Odrzucony", variant: "destructive" },
    expired: { label: "Wygasł", variant: "secondary" },
  };
  const cfg = revoked ? { label: "Unieważniony", variant: "destructive" as const } : map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
