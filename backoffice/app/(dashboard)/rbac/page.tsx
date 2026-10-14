"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { deactivateTeamMember, getAuditLog, getTeamMembers, inviteTeamMember, resetTeamMemberPassword, updateTeamMemberRole } from "@/core/api/backoffice";
import type { AuditLogEntry, BackofficeRole, BackofficeTeamMember } from "@/core/types";

const ROLES: BackofficeRole[] = ["SUPER_ADMIN", "SUPPORT_AGENT", "FINANCE"];
const ROLE_LABEL: Record<BackofficeRole, string> = {
  SUPER_ADMIN: "Super Admin — pełny dostęp",
  SUPPORT_AGENT: "Support Agent — zgłoszenia i organizacje",
  FINANCE: "Finance — raporty i faktury",
};

const dt = (v: string) => new Date(v).toLocaleString("pl-PL");

export default function RbacPage() {
  const [members, setMembers] = useState<BackofficeTeamMember[] | null>(null);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[] | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<BackofficeRole>("SUPPORT_AGENT");

  const loadMembers = () =>
    getTeamMembers().then(setMembers).catch((e) => toast.error(e.message || "Nie udało się pobrać zespołu."));
  const loadAudit = () =>
    getAuditLog({ page_size: 50 })
      .then((res) => setAuditLog(res.items))
      .catch((e) => toast.error(e.message || "Nie udało się pobrać dziennika zdarzeń."));

  useEffect(() => {
    loadMembers();
    loadAudit();
  }, []);

  const invite = async () => {
    if (!email.trim()) return;
    setSaving(true);
    try {
      const created = await inviteTeamMember(email.trim(), role);
      // No email-sending infra exists yet — the temp password only ever appears here, once.
      toast.success(`Konto ${email.trim()} utworzone. Hasło tymczasowe: ${created.temporary_password}`, {
        duration: 30000,
      });
      setOpen(false);
      setEmail("");
      loadMembers();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się zaprosić użytkownika.");
    } finally {
      setSaving(false);
    }
  };

  const changeRole = async (member: BackofficeTeamMember, newRole: BackofficeRole) => {
    try {
      await updateTeamMemberRole(member.id, newRole);
      toast.success(`Rola ${member.name} zmieniona na ${newRole}.`);
      loadMembers();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się zmienić roli.");
    }
  };

  const deactivate = async (member: BackofficeTeamMember) => {
    try {
      await deactivateTeamMember(member.id);
      toast.success(`Konto ${member.name} dezaktywowane.`);
      loadMembers();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się dezaktywować konta.");
    }
  };

  const resetPassword = async (member: BackofficeTeamMember) => {
    try {
      const res = await resetTeamMemberPassword(member.id);
      // Only ever shown here, once — no email infra to resend it if it's missed.
      toast.success(`Nowe hasło tymczasowe dla ${member.name}: ${res.temporary_password}`, {
        duration: 30000,
      });
    } catch (e: any) {
      toast.error(e.message || "Nie udało się zresetować hasła.");
    }
  };

  return (
    <div>
      <PageHeader
        title="Uprawnienia i Audit Log"
        description="Zespół Backoffice, role RBAC oraz dziennik wrażliwych działań."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4" /> Zaproś do zespołu</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Zaproś członka zespołu</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="invite-email">E-mail</Label>
                  <Input id="invite-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Rola</Label>
                  <Select value={role} onValueChange={(v) => setRole(v as BackofficeRole)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ROLES.map((r) => (
                        <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Anuluj</Button>
                <Button isLoading={saving} onClick={invite} disabled={!email.trim()}>Wyślij zaproszenie</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <Tabs defaultValue="team">
        <TabsList>
          <TabsTrigger value="team">Zespół</TabsTrigger>
          <TabsTrigger value="audit">Dziennik zdarzeń</TabsTrigger>
        </TabsList>

        <TabsContent value="team">
          <Card>
            <CardContent className="p-0">
              {!members ? (
                <div className="space-y-2 p-4">
                  {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10" />)}
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Użytkownik</TableHead>
                      <TableHead>Rola</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Ostatnie logowanie</TableHead>
                      <TableHead className="text-right">Akcje</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {members.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell>
                          <p className="font-medium text-slate-900">{m.name}</p>
                          <p className="text-xs text-slate-500">{m.email}</p>
                        </TableCell>
                        <TableCell>
                          <Select value={m.role} onValueChange={(v) => changeRole(m, v as BackofficeRole)}>
                            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {ROLES.map((r) => (
                                <SelectItem key={r} value={r}>{r}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Badge variant={m.is_active ? "success" : "secondary"}>{m.is_active ? "Aktywne" : "Nieaktywne"}</Badge>
                        </TableCell>
                        <TableCell className="text-sm text-slate-500">{m.last_login_at ? dt(m.last_login_at) : "Nigdy"}</TableCell>
                        <TableCell className="text-right space-x-2">
                          <Button size="sm" variant="outline" onClick={() => resetPassword(m)}>
                            Resetuj hasło
                          </Button>
                          <Button size="sm" variant="outline" disabled={!m.is_active} onClick={() => deactivate(m)}>
                            Dezaktywuj
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit">
          <Card>
            <CardHeader>
              <CardTitle>Dziennik wrażliwych działań</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {!auditLog ? (
                <div className="space-y-2 p-4">
                  {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}
                </div>
              ) : auditLog.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">Brak zarejestrowanych zdarzeń.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kto</TableHead>
                      <TableHead>Akcja</TableHead>
                      <TableHead>Organizacja</TableHead>
                      <TableHead>Szczegóły</TableHead>
                      <TableHead>Data</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditLog.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="text-sm font-medium text-slate-900">{e.actor_name}</TableCell>
                        <TableCell className="text-sm text-slate-600">{e.action}</TableCell>
                        <TableCell className="text-sm text-slate-500">{e.tenant_name || e.tenant_id || "—"}</TableCell>
                        <TableCell className="max-w-xs truncate text-sm text-slate-500">{e.details || "—"}</TableCell>
                        <TableCell className="text-sm text-slate-500">{dt(e.created_at)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
