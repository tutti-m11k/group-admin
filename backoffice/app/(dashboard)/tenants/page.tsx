"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { TenantStatusBadge } from "@/components/status-badges";
import { getTenants, updateTenantStatus, createTenant } from "@/core/api/backoffice";
import type { Tenant, TenantStatus } from "@/core/types";

const STATUSES: TenantStatus[] = ["TRIAL", "ACTIVE", "SUSPENDED", "CANCELLED"];
const EMPTY_NEW_TENANT = { name: "", domain: "", infra_name: "", contact_name: "", contact_email: "" };

export default function TenantsPage() {
  const router = useRouter();
  const [tenants, setTenants] = useState<Tenant[] | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newTenant, setNewTenant] = useState(EMPTY_NEW_TENANT);
  const [creating, setCreating] = useState(false);

  const load = () => {
    getTenants({ search: search || undefined, status: (statusFilter as TenantStatus) || undefined })
      .then((res) => setTenants(res.items))
      .catch((e) => toast.error(e.message || "Nie udało się pobrać listy organizacji."));
  };

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter]);

  const toggleSuspend = async (tenant: Tenant) => {
    const nextStatus: TenantStatus = tenant.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    setBusyId(tenant.id);
    try {
      await updateTenantStatus(tenant.id, nextStatus);
      toast.success(nextStatus === "SUSPENDED" ? `Organizacja ${tenant.name} zawieszona.` : `Organizacja ${tenant.name} aktywowana.`);
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się zmienić statusu organizacji.");
    } finally {
      setBusyId(null);
    }
  };

  const addTenant = async () => {
    if (!newTenant.name || !newTenant.domain || !newTenant.infra_name) return;
    setCreating(true);
    try {
      await createTenant(newTenant);
      toast.success(`Organizacja ${newTenant.name} dodana do rejestru.`);
      setAddOpen(false);
      setNewTenant(EMPTY_NEW_TENANT);
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się dodać organizacji.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Organizacje i płatności" description="Rejestr filharmonii, agencji i organizatorów: kontakt, umowy oraz rozliczenia." />
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" /> Dodaj organizację
        </Button>
      </div>

      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Szukaj po nazwie, domenie..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={statusFilter || "ALL"} onValueChange={(v) => setStatusFilter(v === "ALL" ? "" : v)}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Wszystkie statusy</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {!tenants ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : tenants.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">Brak organizacji spełniających kryteria.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organizacja</TableHead>
                  <TableHead>Kontakt</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Akcje</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tenants.map((t) => (
                  <TableRow key={t.id} className="cursor-pointer" onClick={() => router.push(`/tenants/${t.id}`)}>
                    <TableCell>
                      <p className="font-medium text-slate-900">{t.name}</p>
                      <p className="text-xs text-slate-500">{t.domain}</p>
                    </TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {t.contact_name || t.contact_email ? (
                        <>
                          {t.contact_name && <p>{t.contact_name}</p>}
                          {t.contact_email && <p className="text-xs text-slate-400">{t.contact_email}</p>}
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <TenantStatusBadge status={t.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant={t.status === "SUSPENDED" ? "default" : "outline"}
                        isLoading={busyId === t.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSuspend(t);
                        }}
                      >
                        {t.status === "SUSPENDED" ? "Aktywuj" : "Zawieś"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dodaj organizację do rejestru</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="new_name">Nazwa</Label>
              <Input id="new_name" value={newTenant.name} onChange={(e) => setNewTenant({ ...newTenant, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new_domain">Domena</Label>
              <Input id="new_domain" placeholder="filharmonia.pl" value={newTenant.domain} onChange={(e) => setNewTenant({ ...newTenant, domain: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="new_infra_name">Identyfikator techniczny</Label>
              <Input id="new_infra_name" placeholder="np. filharmonia-krakowska" value={newTenant.infra_name} onChange={(e) => setNewTenant({ ...newTenant, infra_name: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="new_contact_name">Osoba kontaktowa</Label>
                <Input id="new_contact_name" value={newTenant.contact_name} onChange={(e) => setNewTenant({ ...newTenant, contact_name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new_contact_email">E-mail</Label>
                <Input id="new_contact_email" type="email" value={newTenant.contact_email} onChange={(e) => setNewTenant({ ...newTenant, contact_email: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Anuluj</Button>
            <Button
              isLoading={creating}
              disabled={!newTenant.name || !newTenant.domain || !newTenant.infra_name}
              onClick={addTenant}
            >
              Dodaj organizację
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
