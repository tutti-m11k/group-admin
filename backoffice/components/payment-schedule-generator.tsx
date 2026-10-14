"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Eye } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { generatePaymentSchedule } from "@/core/api/backoffice";
import type { PaymentScheduleFrequency, PaymentScheduleGeneratePayload, PaymentScheduleGenerateResult } from "@/core/types";

const FREQUENCIES: { value: PaymentScheduleFrequency; label: string; months: number }[] = [
  { value: "monthly", label: "Co miesiąc", months: 1 },
  { value: "quarterly", label: "Co kwartał", months: 3 },
  { value: "semiannual", label: "Co pół roku", months: 6 },
  { value: "yearly", label: "Co rok", months: 12 },
];

const money = (v: number, currency: string) => new Intl.NumberFormat("pl-PL", { style: "currency", currency }).format(v);

export interface PaymentScheduleGeneratorInitial {
  start_date?: string;
  amount?: number;
  currency?: string;
}

const initialForm = (initial?: PaymentScheduleGeneratorInitial) => ({
  start_date: initial?.start_date || new Date().toISOString().slice(0, 10),
  frequency: "monthly" as PaymentScheduleFrequency,
  mode: "count" as "count" | "end_date",
  count: "12",
  end_date: "",
  amount: initial?.amount ? String(initial.amount) : "",
  currency: initial?.currency || "PLN",
  day: "start",
  note_template: "Abonament {period}",
  replace_future_pending: false,
});

interface Props {
  tenantId: string;
  monthlyFee?: number | null;
  initial?: PaymentScheduleGeneratorInitial;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

// Rodzic montuje dialog z nowym `key` przy każdym otwarciu, więc formularz startuje od zera.
export function PaymentScheduleGeneratorDialog({ tenantId, monthlyFee, initial, open, onOpenChange, onSaved }: Props) {
  const [form, setForm] = useState(() => initialForm(initial));
  const [preview, setPreview] = useState<PaymentScheduleGenerateResult | null>(null);
  const [previewKey, setPreviewKey] = useState("");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [saving, setSaving] = useState(false);

  const months = FREQUENCIES.find((f) => f.value === form.frequency)?.months ?? 1;
  const defaultAmount = monthlyFee ? monthlyFee * months : null;

  const payload = useMemo((): Omit<PaymentScheduleGeneratePayload, "dry_run"> => ({
    start_date: form.start_date,
    frequency: form.frequency,
    ...(form.mode === "count" ? { count: Number(form.count) } : { end_date: form.end_date }),
    ...(form.amount ? { amount: Number(form.amount) } : {}),
    currency: form.currency.toUpperCase(),
    ...(form.day === "start" ? {} : { day_of_month: form.day === "last" ? "last" : Number(form.day) }),
    note_template: form.note_template,
    replace_future_pending: form.replace_future_pending,
  }), [form]);
  const currentKey = JSON.stringify(payload);
  const previewIsCurrent = preview !== null && previewKey === currentKey;

  const formValid =
    !!form.start_date &&
    (form.mode === "count" ? Number(form.count) >= 1 : !!form.end_date) &&
    form.currency.length === 3 &&
    (!!form.amount || !!defaultAmount);

  const set = (patch: Partial<ReturnType<typeof initialForm>>) => setForm((prev) => ({ ...prev, ...patch }));

  const loadPreview = async () => {
    setLoadingPreview(true);
    try {
      const result = await generatePaymentSchedule(tenantId, { ...payload, dry_run: true });
      setPreview(result);
      setPreviewKey(currentKey);
    } catch (e: any) {
      setPreview(null);
      toast.error(e.message || "Nie udało się przygotować podglądu.");
    } finally {
      setLoadingPreview(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const result = await generatePaymentSchedule(tenantId, { ...payload, dry_run: false });
      toast.success(`Zapisano harmonogram: ${result.count} rat.`);
      onOpenChange(false);
      onSaved();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się zapisać harmonogramu.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Generuj harmonogram płatności</DialogTitle>
          <DialogDescription>
            Raty zostaną zapisane jako jedna seria ze statusem „Oczekuje”. Najpierw sprawdź podgląd.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="gen_start_date">Data startu</Label>
            <Input id="gen_start_date" type="date" value={form.start_date} onChange={(e) => set({ start_date: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Częstotliwość</Label>
            <Select value={form.frequency} onValueChange={(v) => set({ frequency: v as PaymentScheduleFrequency })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {FREQUENCIES.map((f) => (
                  <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Zakres</Label>
            <Select value={form.mode} onValueChange={(v) => set({ mode: v as "count" | "end_date" })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="count">Liczba rat</SelectItem>
                <SelectItem value="end_date">Do daty końcowej</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {form.mode === "count" ? (
            <div className="space-y-1.5">
              <Label htmlFor="gen_count">Liczba rat (maks. 120)</Label>
              <Input id="gen_count" type="number" min="1" max="120" value={form.count} onChange={(e) => set({ count: e.target.value })} />
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="gen_end_date">Data końcowa</Label>
              <Input id="gen_end_date" type="date" value={form.end_date} onChange={(e) => set({ end_date: e.target.value })} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="gen_amount">Kwota raty</Label>
            <Input
              id="gen_amount"
              type="number"
              min="0"
              step="0.01"
              placeholder={defaultAmount ? `${defaultAmount} (opłata miesięczna × ${months})` : "Brak opłaty miesięcznej – podaj kwotę"}
              value={form.amount}
              onChange={(e) => set({ amount: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gen_currency">Waluta</Label>
            <Input id="gen_currency" maxLength={3} value={form.currency} onChange={(e) => set({ currency: e.target.value.toUpperCase() })} />
          </div>
          <div className="space-y-1.5">
            <Label>Dzień płatności</Label>
            <Select value={form.day} onValueChange={(v) => set({ day: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="start">Jak w dacie startu</SelectItem>
                <SelectItem value="last">Ostatni dzień miesiąca</SelectItem>
                {Array.from({ length: 28 }, (_, i) => String(i + 1)).map((d) => (
                  <SelectItem key={d} value={d}>{d}. dzień miesiąca</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gen_note">Opis raty</Label>
            <Input id="gen_note" value={form.note_template} onChange={(e) => set({ note_template: e.target.value })} />
            <p className="text-xs text-slate-500">{"{period}"} zamienia się na okres, np. 10/2026, Q4 2026 lub 2026.</p>
          </div>
        </div>

        <label className="flex items-center gap-3 rounded-lg border p-3 text-sm">
          <Switch checked={form.replace_future_pending} onCheckedChange={(v) => set({ replace_future_pending: v })} />
          <span>
            Zastąp przyszłe raty oczekujące
            <span className="block text-xs text-slate-500">Raty opłacone i zaległe nigdy nie są usuwane.</span>
          </span>
        </label>

        {previewIsCurrent && preview && (
          <div className="space-y-3">
            {preview.past_count > 0 && (
              <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{preview.past_count} z {preview.count} rat ma termin w przeszłości.</span>
              </div>
            )}
            {preview.replaced_count > 0 && (
              <div className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Zapis usunie {preview.replaced_count} przyszłych rat oczekujących tej organizacji.</span>
              </div>
            )}
            {!form.replace_future_pending && preview.future_pending_count > 0 && (
              <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Organizacja ma już {preview.future_pending_count} przyszłych rat oczekujących. Zostaną zachowane obok nowej serii.</span>
              </div>
            )}
            <div className="max-h-72 overflow-y-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Termin</TableHead>
                    <TableHead>Kwota</TableHead>
                    <TableHead>Opis</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.items.map((item) => (
                    <TableRow key={item.due_date}>
                      <TableCell className={item.in_past ? "text-amber-800" : undefined}>{item.due_date}</TableCell>
                      <TableCell>{money(item.amount, item.currency)}</TableCell>
                      <TableCell className="text-sm text-slate-500">{item.note || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="text-right text-sm font-medium text-slate-700">
              Razem: {preview.count} rat, {money(preview.total, preview.currency)}
            </p>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Anuluj</Button>
          <Button variant="outline" isLoading={loadingPreview} disabled={!formValid} onClick={loadPreview}>
            <Eye className="h-4 w-4" /> {preview && !previewIsCurrent ? "Odśwież podgląd" : "Podgląd"}
          </Button>
          <Button isLoading={saving} disabled={!previewIsCurrent} onClick={save}>Zapisz</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
