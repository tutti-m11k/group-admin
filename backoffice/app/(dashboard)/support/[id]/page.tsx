"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Send } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TicketPriorityBadge, TicketStatusBadge } from "@/components/status-badges";
import { cn } from "@/core/utils/cn";
import { getTicket, getTicketMessages, replyToTicket, updateTicketStatus } from "@/core/api/backoffice";
import type { SupportMessage, SupportTicket, TicketPriority, TicketStatus } from "@/core/types";

const STATUSES: TicketStatus[] = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];
const PRIORITIES: TicketPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const dt = (v: string) => new Date(v).toLocaleString("pl-PL");

export default function TicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[] | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  const load = () => {
    getTicket(id).then(setTicket).catch((e) => toast.error(e.message || "Nie udało się pobrać zgłoszenia."));
    getTicketMessages(id).then(setMessages).catch((e) => toast.error(e.message || "Nie udało się pobrać wiadomości."));
  };

  useEffect(load, [id]);

  const sendReply = async () => {
    if (!reply.trim()) return;
    setSending(true);
    try {
      await replyToTicket(id, reply.trim());
      setReply("");
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się wysłać odpowiedzi.");
    } finally {
      setSending(false);
    }
  };

  const changeStatus = async (status: TicketStatus) => {
    try {
      await updateTicketStatus(id, status);
      toast.success("Status zgłoszenia zaktualizowany.");
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się zmienić statusu.");
    }
  };

  const changePriority = async (priority: TicketPriority) => {
    if (!ticket) return;
    try {
      await updateTicketStatus(id, ticket.status, priority);
      toast.success("Priorytet zgłoszenia zaktualizowany.");
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się zmienić priorytetu.");
    }
  };

  return (
    <div>
      <Button variant="ghost" size="sm" className="mb-4" onClick={() => router.push("/support")}>
        <ArrowLeft className="h-4 w-4" /> Wróć do listy zgłoszeń
      </Button>

      {!ticket ? (
        <Skeleton className="h-32" />
      ) : (
        <Card className="mb-4">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <h1 className="text-xl font-bold text-slate-900">{ticket.subject}</h1>
              <p className="mt-1 text-sm text-slate-500">Organizacja: {ticket.tenant_name || ticket.tenant_id}</p>
              <div className="mt-2 flex items-center gap-2">
                <TicketPriorityBadge priority={ticket.priority} />
                <TicketStatusBadge status={ticket.status} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Select value={ticket.priority} onValueChange={(v) => changePriority(v as TicketPriority)}>
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>{p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={ticket.status} onValueChange={(v) => changeStatus(v as TicketStatus)}>
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-5">
          <div className="max-h-[50vh] space-y-4 overflow-y-auto pr-1">
            {!messages ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-16" />
                ))}
              </div>
            ) : messages.length === 0 ? (
              <p className="text-center text-sm text-slate-500">Brak wiadomości w tym zgłoszeniu.</p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    "max-w-[80%] rounded-lg border p-3",
                    m.sender_type === "SUPERADMIN" ? "ml-auto bg-slate-900 text-slate-50 border-slate-900" : "bg-white"
                  )}
                >
                  <p className="text-sm whitespace-pre-wrap">{m.message}</p>
                  <p className={cn("mt-1 text-xs", m.sender_type === "SUPERADMIN" ? "text-slate-300" : "text-slate-400")}>
                    {m.sender_name || (m.sender_type === "SUPERADMIN" ? "Wsparcie" : "Organizacja")} · {dt(m.created_at)}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="mt-4 flex gap-2 border-t pt-4">
            <Textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Napisz odpowiedź do organizacji..."
              rows={2}
              className="flex-1"
            />
            <Button onClick={sendReply} isLoading={sending} disabled={!reply.trim()}>
              <Send className="h-4 w-4" /> Wyślij
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
