"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { TicketPriorityBadge, TicketStatusBadge } from "@/components/status-badges";
import { getTickets } from "@/core/api/backoffice";
import type { SupportTicket, TicketPriority, TicketStatus } from "@/core/types";

const STATUSES: TicketStatus[] = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];
const PRIORITIES: TicketPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];

const CATEGORY_LABEL: Record<string, string> = {
  BILLING: "Płatność",
  AI_ENGINE: "Inne",
  EVENTS: "Eventy i obsada",
  NOTIFICATIONS: "Powiadomienia",
  INTEGRATIONS: "Integracja",
  OTHER: "Inne",
};

export default function SupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[] | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");

  useEffect(() => {
    getTickets({ status: statusFilter || undefined, priority: priorityFilter || undefined })
      .then((res) => setTickets(res.items))
      .catch((e) => toast.error(e.message || "Nie udało się pobrać zgłoszeń."));
  }, [statusFilter, priorityFilter]);

  return (
    <div>
      <PageHeader title="Centrum Wsparcia" description="Zgłoszenia organizacji — przypisanie, rozmowa i priorytety." />

      <Card className="mb-4">
        <CardContent className="flex flex-wrap gap-3 p-4">
          <Select value={statusFilter || "ALL"} onValueChange={(v) => setStatusFilter(v === "ALL" ? "" : v)}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Wszystkie statusy</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={priorityFilter || "ALL"} onValueChange={(v) => setPriorityFilter(v === "ALL" ? "" : v)}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Priorytet" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Wszystkie priorytety</SelectItem>
              {PRIORITIES.map((p) => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {!tickets ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : tickets.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">Brak zgłoszeń spełniających kryteria.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Temat</TableHead>
                  <TableHead>Organizacja</TableHead>
                  <TableHead>Kategoria</TableHead>
                  <TableHead>Priorytet</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Przypisane do</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tickets.map((t) => (
                  <TableRow key={t.id} className="cursor-pointer">
                    <TableCell>
                      <Link href={`/support/${t.id}`} className="font-medium text-slate-900 hover:underline">
                        {t.subject}
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">{t.tenant_name || t.tenant_id}</TableCell>
                    <TableCell className="text-sm text-slate-500">{CATEGORY_LABEL[t.category] || t.category}</TableCell>
                    <TableCell><TicketPriorityBadge priority={t.priority} /></TableCell>
                    <TableCell><TicketStatusBadge status={t.status} /></TableCell>
                    <TableCell className="text-sm text-slate-500">{t.assigned_to_name || "Nieprzypisane"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
