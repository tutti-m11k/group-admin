"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, CalendarRange, Check, FileText, Plus, Trash2 } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileInput } from "@/components/ui/file-input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PaymentScheduleGeneratorDialog, type PaymentScheduleGeneratorInitial } from "@/components/payment-schedule-generator";
import { TenantDocumentsPanel } from "@/components/tenant-documents-panel";
import { TenantStatusBadge, PaymentScheduleStatusBadge } from "@/components/status-badges";
import {
  getTenant,
  updateTenant,
  uploadTenantContract,
  getTenantPaymentSchedule,
  createPaymentScheduleEntry,
  updatePaymentScheduleEntry,
  deletePaymentScheduleSeries,
} from "@/core/api/backoffice";
import type { ContractTerms, Tenant, TenantPaymentScheduleEntry } from "@/core/types";
import { FINANCE_ROLES, useHasRole } from "@/core/utils/use-roles";

const dt = (v: string) => new Date(v).toLocaleString("pl-PL");
const pln = (v: number) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(v);

export default function TenantDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const canManageFinance = useHasRole(FINANCE_ROLES);

  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [schedule, setSchedule] = useState<TenantPaymentScheduleEntry[] | null>(null);

  const [contact, setContact] = useState({ contact_name: "", contact_email: "", contact_phone: "", notes: "" });
  const [legal, setLegal] = useState({ legal_name: "", tax_id: "", address_line: "", postal_code: "", city: "" });
  const [tab, setTab] = useState("contact");
  const [generatorInitial, setGeneratorInitial] = useState<PaymentScheduleGeneratorInitial | undefined>(undefined);
  const [rates, setRates] = useState({ monthly_fee_pln: "", ai_credit_margin_pct: "", rate_notes: "" });
  const [savingContact, setSavingContact] = useState(false);
  const [savingRates, setSavingRates] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyEntryId, setBusyEntryId] = useState<string | null>(null);
  const [newEntry, setNewEntry] = useState({ due_date: "", amount: "", note: "" });
  const [addingEntry, setAddingEntry] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [generatorKey, setGeneratorKey] = useState(0);
  const [seriesToDelete, setSeriesToDelete] = useState<string | null>(null);
  const [deletingSeries, setDeletingSeries] = useState(false);

  const load = () => {
    getTenant(id)
      .then((t) => {
        setTenant(t);
        setContact({
          contact_name: t.contact_name || "",
          contact_email: t.contact_email || "",
          contact_phone: t.contact_phone || "",
          notes: t.notes || "",
        });
        setLegal({
          legal_name: t.legal_name || "",
          tax_id: t.tax_id || "",
          address_line: t.address_line || "",
          postal_code: t.postal_code || "",
          city: t.city || "",
        });
        setRates({
          monthly_fee_pln: t.monthly_fee_pln?.toString() || "",
          ai_credit_margin_pct: t.ai_credit_margin_pct?.toString() || "",
          rate_notes: t.rate_notes || "",
        });
      })
      .catch((e) => toast.error(e.message || "Nie udało się pobrać organizacji."));
    getTenantPaymentSchedule(id)
      .then(setSchedule)
      .catch((e) => toast.error(e.message || "Nie udało się pobrać kalendarza płatności."));
  };

  useEffect(load, [id]);

  const saveContact = async () => {
    setSavingContact(true);
    try {
      await updateTenant(id, {
        ...contact,
        legal_name: legal.legal_name || null,
        tax_id: legal.tax_id || null,
        address_line: legal.address_line || null,
        postal_code: legal.postal_code || null,
        city: legal.city || null,
      });
      toast.success("Dane organizacji zapisane.");
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się zapisać danych kontaktowych.");
    } finally {
      setSavingContact(false);
    }
  };

  const saveRates = async () => {
    setSavingRates(true);
    try {
      await updateTenant(id, {
        monthly_fee_pln: rates.monthly_fee_pln ? Number(rates.monthly_fee_pln) : null,
        ai_credit_margin_pct: rates.ai_credit_margin_pct ? Number(rates.ai_credit_margin_pct) : null,
        rate_notes: rates.rate_notes || null,
      });
      toast.success("Stawki zapisane.");
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się zapisać stawek.");
    } finally {
      setSavingRates(false);
    }
  };

  const uploadContract = async (file: File) => {
    setUploading(true);
    try {
      await uploadTenantContract(id, file);
      toast.success("Umowa wgrana.");
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się wgrać umowy.");
    } finally {
      setUploading(false);
    }
  };

  const markPaid = async (entryId: string) => {
    setBusyEntryId(entryId);
    try {
      await updatePaymentScheduleEntry(id, entryId, { status: "PAID" });
      toast.success("Oznaczono jako opłacone.");
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się zaktualizować terminu.");
    } finally {
      setBusyEntryId(null);
    }
  };

  const addEntry = async () => {
    if (!newEntry.due_date || !newEntry.amount) return;
    setAddingEntry(true);
    try {
      await createPaymentScheduleEntry(id, {
        due_date: newEntry.due_date,
        amount: Number(newEntry.amount),
        note: newEntry.note || undefined,
      });
      toast.success("Termin płatności dodany.");
      setNewEntry({ due_date: "", amount: "", note: "" });
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się dodać terminu.");
    } finally {
      setAddingEntry(false);
    }
  };

  // Serie numerujemy w kolejności pierwszej raty, żeby etykieta była czytelna na liście.
  const seriesLabels = new Map<string, string>();
  schedule?.forEach((entry) => {
    if (entry.series_id && !seriesLabels.has(entry.series_id)) {
      seriesLabels.set(entry.series_id, `Seria ${seriesLabels.size + 1}`);
    }
  });
  const seriesFirstEntry = new Set(
    Array.from(seriesLabels.keys()).map((sid) => schedule?.find((entry) => entry.series_id === sid)?.id)
  );
  const seriesEntries = seriesToDelete ? (schedule ?? []).filter((entry) => entry.series_id === seriesToDelete) : [];
  const seriesPendingCount = seriesEntries.filter((entry) => entry.status === "PENDING").length;

  const openScheduleGenerator = (initial?: PaymentScheduleGeneratorInitial) => {
    setGeneratorInitial(initial);
    setGeneratorKey((k) => k + 1);
    setGeneratorOpen(true);
  };

  const generateScheduleFromContract = (terms: ContractTerms) => {
    setTab("schedule");
    openScheduleGenerator({ start_date: terms.start_date, amount: terms.monthly_fee ?? undefined, currency: terms.currency });
  };

  const deleteSeries = async () => {
    if (!seriesToDelete) return;
    setDeletingSeries(true);
    try {
      const result = await deletePaymentScheduleSeries(id, seriesToDelete);
      toast.success(result.kept ? `Usunięto ${result.deleted} rat, pozostawiono ${result.kept} rozliczonych.` : `Usunięto ${result.deleted} rat.`);
      setSeriesToDelete(null);
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się usunąć serii.");
    } finally {
      setDeletingSeries(false);
    }
  };

  return (
    <div>
      <Button variant="ghost" size="sm" className="mb-4" onClick={() => router.push("/tenants")}>
        <ArrowLeft className="h-4 w-4" /> Wróć do listy organizacji
      </Button>

      {!tenant ? (
        <Skeleton className="h-24" />
      ) : (
        <Card className="mb-4">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <h1 className="text-xl font-bold text-slate-900">{tenant.name}</h1>
              <p className="mt-1 text-sm text-slate-500">{tenant.domain}</p>
            </div>
            <TenantStatusBadge status={tenant.status} />
          </CardContent>
        </Card>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="contact">Kontakt</TabsTrigger>
          <TabsTrigger value="documents">Umowy online</TabsTrigger>
          <TabsTrigger value="contract">Umowa (PDF)</TabsTrigger>
          <TabsTrigger value="schedule">Kalendarz płatności</TabsTrigger>
          <TabsTrigger value="rates">Stawki</TabsTrigger>
        </TabsList>

        <TabsContent value="contact">
          <Card>
            <CardContent className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="contact_name">Osoba kontaktowa</Label>
                  <Input id="contact_name" value={contact.contact_name} onChange={(e) => setContact({ ...contact, contact_name: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact_email">E-mail</Label>
                  <Input id="contact_email" type="email" value={contact.contact_email} onChange={(e) => setContact({ ...contact, contact_email: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact_phone">Telefon</Label>
                  <Input id="contact_phone" value={contact.contact_phone} onChange={(e) => setContact({ ...contact, contact_phone: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="notes">Notatki</Label>
                <Textarea id="notes" rows={4} value={contact.notes} onChange={(e) => setContact({ ...contact, notes: e.target.value })} />
              </div>
              <div className="border-t pt-4">
                <p className="mb-3 text-sm font-medium text-slate-700">Dane prawne (do umów B2B)</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="legal_name">Pełna nazwa prawna</Label>
                    <Input id="legal_name" value={legal.legal_name} onChange={(e) => setLegal({ ...legal, legal_name: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="tax_id">NIP</Label>
                    <Input id="tax_id" placeholder="0000000000" value={legal.tax_id} onChange={(e) => setLegal({ ...legal, tax_id: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="address_line">Ulica i numer</Label>
                    <Input id="address_line" value={legal.address_line} onChange={(e) => setLegal({ ...legal, address_line: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="postal_code">Kod pocztowy</Label>
                    <Input id="postal_code" placeholder="00-000" value={legal.postal_code} onChange={(e) => setLegal({ ...legal, postal_code: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="city">Miejscowość</Label>
                    <Input id="city" value={legal.city} onChange={(e) => setLegal({ ...legal, city: e.target.value })} />
                  </div>
                </div>
              </div>
              <Button onClick={saveContact} isLoading={savingContact} disabled={!tenant || savingContact}>Zapisz</Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents">
          <TenantDocumentsPanel tenantId={id} canManage={canManageFinance} onGenerateSchedule={generateScheduleFromContract} />
        </TabsContent>

        <TabsContent value="contract">
          <Card>
            <CardContent className="space-y-4 p-5">
              <FileInput accept="application/pdf" onFileSelected={uploadContract} placeholder="Wybierz umowę (PDF) lub przeciągnij tutaj" />
              {uploading && <p className="text-sm text-slate-500">Wgrywanie...</p>}

              {tenant?.contracts && tenant.contracts.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-slate-700">Historia umów</p>
                  {tenant.contracts.map((c) => (
                    <a
                      key={c.id}
                      href={c.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 rounded-lg border p-3 text-sm hover:bg-slate-50"
                    >
                      <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                      <span className="flex-1 truncate font-medium text-slate-700">{c.filename}</span>
                      <span className="text-xs text-slate-400">{dt(c.uploaded_at)}</span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">Brak wgranych umów.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule">
          {canManageFinance && (
            <div className="mb-3 flex justify-end">
              <Button onClick={() => openScheduleGenerator()} disabled={!tenant}>
                <CalendarRange className="h-4 w-4" /> Generuj harmonogram
              </Button>
            </div>
          )}
          <Card>
            <CardContent className="p-0">
              {!schedule ? (
                <div className="space-y-2 p-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-10" />
                  ))}
                </div>
              ) : schedule.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-500">Brak terminów płatności.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Termin</TableHead>
                      <TableHead>Kwota</TableHead>
                      <TableHead>Notatka</TableHead>
                      <TableHead>Seria</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Akcje</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {schedule.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell>
                          {entry.due_date}
                          {entry.days_overdue ? <span className="block text-xs text-red-700">{entry.days_overdue} dni po terminie</span> : null}
                          {entry.paid_at ? <span className="block text-xs text-slate-500">opłacono {dt(entry.paid_at)}</span> : null}
                        </TableCell>
                        <TableCell>{pln(entry.amount)}</TableCell>
                        <TableCell className="max-w-xs truncate text-sm text-slate-500">{entry.note || "—"}</TableCell>
                        <TableCell>
                          {entry.series_id ? (
                            <Badge variant="outline" title={entry.series_id}>{seriesLabels.get(entry.series_id)}</Badge>
                          ) : (
                            <span className="text-sm text-slate-400">—</span>
                          )}
                        </TableCell>
                        <TableCell><PaymentScheduleStatusBadge status={entry.status} /></TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            {canManageFinance && entry.status !== "PAID" && (
                              <Button size="sm" variant="outline" isLoading={busyEntryId === entry.id} onClick={() => markPaid(entry.id)}>
                                <Check className="h-4 w-4" /> Oznacz jako opłacone
                              </Button>
                            )}
                            {canManageFinance && entry.series_id && seriesFirstEntry.has(entry.id) && (
                              <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setSeriesToDelete(entry.series_id!)}>
                                <Trash2 className="h-4 w-4" /> Usuń serię
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {canManageFinance && (
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">Dodaj termin płatności</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-end gap-3 p-5 pt-0">
              <div className="space-y-1.5">
                <Label htmlFor="due_date">Termin</Label>
                <Input id="due_date" type="date" value={newEntry.due_date} onChange={(e) => setNewEntry({ ...newEntry, due_date: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="amount">Kwota (PLN)</Label>
                <Input id="amount" type="number" min="0" step="0.01" value={newEntry.amount} onChange={(e) => setNewEntry({ ...newEntry, amount: e.target.value })} />
              </div>
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="entry_note">Notatka</Label>
                <Input id="entry_note" value={newEntry.note} onChange={(e) => setNewEntry({ ...newEntry, note: e.target.value })} />
              </div>
              <Button onClick={addEntry} isLoading={addingEntry} disabled={!newEntry.due_date || !newEntry.amount}>
                <Plus className="h-4 w-4" /> Dodaj
              </Button>
            </CardContent>
          </Card>
          )}
        </TabsContent>

        <TabsContent value="rates">
          <Card>
            <CardContent className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="monthly_fee_pln">Miesięczny abonament (PLN)</Label>
                  <Input id="monthly_fee_pln" type="number" min="0" step="0.01" value={rates.monthly_fee_pln} onChange={(e) => setRates({ ...rates, monthly_fee_pln: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ai_credit_margin_pct">Prowizja serwisowa (%)</Label>
                  <Input id="ai_credit_margin_pct" type="number" min="0" step="0.01" value={rates.ai_credit_margin_pct} onChange={(e) => setRates({ ...rates, ai_credit_margin_pct: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rate_notes">Notatki do stawek (np. warunki umowy)</Label>
                <Textarea id="rate_notes" rows={4} value={rates.rate_notes} onChange={(e) => setRates({ ...rates, rate_notes: e.target.value })} />
              </div>
              <Button onClick={saveRates} isLoading={savingRates}>Zapisz</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <PaymentScheduleGeneratorDialog
        key={generatorKey}
        tenantId={id}
        monthlyFee={tenant?.monthly_fee_pln}
        initial={generatorInitial}
        open={generatorOpen}
        onOpenChange={setGeneratorOpen}
        onSaved={load}
      />

      <Dialog open={!!seriesToDelete} onOpenChange={(v) => !v && setSeriesToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Usuń serię {seriesToDelete ? seriesLabels.get(seriesToDelete) : ""}</DialogTitle>
            <DialogDescription>
              Zostanie usuniętych {seriesPendingCount} rat oczekujących.
              {seriesEntries.length > seriesPendingCount && ` ${seriesEntries.length - seriesPendingCount} rat opłaconych lub zaległych pozostanie bez zmian.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSeriesToDelete(null)}>Anuluj</Button>
            <Button variant="destructive" isLoading={deletingSeries} disabled={seriesPendingCount === 0} onClick={deleteSeries}>
              Usuń serię
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
