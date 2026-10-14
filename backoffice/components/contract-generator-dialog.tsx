"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Copy, Eye, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  getDocumentTemplates,
  getTenantDocumentPrefill,
  issueTenantDocument,
  previewTenantDocument,
} from "@/core/api/backoffice";
import type { ContractTerms, DocumentPrefill, DocumentPreviewResult, DocumentTemplate } from "@/core/types";

const SOURCE_LABELS: Record<string, string> = {
  organization: "Dane organizacji",
  platform: "Dane usługodawcy (konfiguracja platformy)",
  custom: "Pola dodatkowe",
};

interface Props {
  tenantId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onIssued: () => void;
}

// Rodzic montuje dialog z nowym `key` przy każdym otwarciu, więc stan startuje od zera.
export function ContractGeneratorDialog({ tenantId, open, onOpenChange, onIssued }: Props) {
  const [templates, setTemplates] = useState<DocumentTemplate[] | null>(null);
  const [templateId, setTemplateId] = useState("");
  const [prefill, setPrefill] = useState<DocumentPrefill | null>(null);
  const [terms, setTerms] = useState<ContractTerms | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [recipient, setRecipient] = useState({ name: "", email: "" });
  const [preview, setPreview] = useState<DocumentPreviewResult | null>(null);
  const [previewKey, setPreviewKey] = useState("");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [accessUrl, setAccessUrl] = useState<string | null>(null);

  useEffect(() => {
    getDocumentTemplates()
      .then((all) => setTemplates(all.filter((t) => t.kind === "b2b_service" && t.is_active)))
      .catch((e) => toast.error(e.message || "Nie udało się pobrać szablonów."));
  }, []);

  const chooseTemplate = async (id: string) => {
    setTemplateId(id);
    setPrefill(null);
    setPreview(null);
    try {
      const data = await getTenantDocumentPrefill(tenantId, id);
      setPrefill(data);
      setTerms(data.contract);
      setValues(Object.fromEntries(data.variables.map((v) => [v.key, v.value])));
      setRecipient({ name: data.recipient.name || "", email: data.recipient.email || "" });
    } catch (e: any) {
      toast.error(e.message || "Nie udało się przygotować danych umowy.");
    }
  };

  const overrides = useMemo(() => {
    const result: Record<string, string> = {};
    prefill?.variables.forEach((v) => {
      if (v.editable && values[v.key] !== v.value) result[v.key] = values[v.key] ?? "";
    });
    return result;
  }, [prefill, values]);

  const payload = terms && templateId ? { template_id: Number(templateId), contract: terms, overrides } : null;
  const currentKey = JSON.stringify(payload);
  const previewIsCurrent = !!preview && previewKey === currentKey;
  const canSend = previewIsCurrent && preview.missing.length === 0 && /\S+@\S+/.test(recipient.email);

  const loadPreview = async () => {
    if (!payload) return;
    setLoadingPreview(true);
    try {
      setPreview(await previewTenantDocument(tenantId, payload));
      setPreviewKey(currentKey);
    } catch (e: any) {
      toast.error(e.message || "Nie udało się przygotować podglądu.");
    } finally {
      setLoadingPreview(false);
    }
  };

  const issue = async (send: boolean) => {
    if (!payload) return;
    setIssuing(true);
    try {
      const result = await issueTenantDocument(tenantId, { ...payload, recipient_name: recipient.name, recipient_email: recipient.email, send });
      onIssued();
      if (send && result.access_url) {
        toast.success(`Umowa wysłana na ${result.document.recipient_email}.`);
        setAccessUrl(result.access_url);
      } else {
        toast.success("Zapisano szkic umowy.");
        onOpenChange(false);
      }
    } catch (e: any) {
      toast.error(e.message || "Nie udało się wystawić umowy.");
    } finally {
      setIssuing(false);
    }
  };

  const setTerm = (patch: Partial<ContractTerms>) => setTerms((prev) => (prev ? { ...prev, ...patch } : prev));
  const groups = ["organization", "custom", "platform"].map((source) => ({
    source,
    items: (prefill?.variables ?? []).filter((v) => v.editable && (v.source === source || (source === "custom" && !SOURCE_LABELS[v.source]))),
  }));

  if (accessUrl) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Umowa wysłana</DialogTitle>
            <DialogDescription>
              Odbiorca dostał e-mail z linkiem ważnym 30 dni. Link jest jednorazowo widoczny tutaj – po zamknięciu można go tylko wygenerować ponownie („Wyślij ponownie”).
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Input readOnly value={accessUrl} className="font-mono text-xs" />
            <Button variant="outline" onClick={() => navigator.clipboard.writeText(accessUrl).then(() => toast.success("Skopiowano link."))}>
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => onOpenChange(false)}>Zamknij</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>Wygeneruj umowę</DialogTitle>
          <DialogDescription>Dane organizacji są uzupełnione automatycznie – zmiany dotyczą tylko tej umowy. Status organizacji nie zmienia się automatycznie.</DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label>Szablon</Label>
          {!templates ? (
            <Skeleton className="h-9" />
          ) : (
            <Select value={templateId} onValueChange={chooseTemplate}>
              <SelectTrigger><SelectValue placeholder="Wybierz szablon umowy" /></SelectTrigger>
              <SelectContent>
                {templates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.name} (v{t.version})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {templateId && !prefill && <Skeleton className="h-48" />}

        {prefill && terms && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-sm font-medium text-slate-700">Warunki umowy</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="c_start">Data rozpoczęcia</Label>
                    <Input id="c_start" type="date" value={terms.start_date} onChange={(e) => setTerm({ start_date: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="c_fee">Opłata miesięczna</Label>
                    <Input id="c_fee" type="number" min="0" step="0.01" value={terms.monthly_fee ?? ""} onChange={(e) => setTerm({ monthly_fee: e.target.value === "" ? null : Number(e.target.value) })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="c_currency">Waluta</Label>
                    <Input id="c_currency" maxLength={3} value={terms.currency} onChange={(e) => setTerm({ currency: e.target.value.toUpperCase() })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="c_term">Termin płatności (dni)</Label>
                    <Input id="c_term" type="number" min="0" value={terms.payment_term_days} onChange={(e) => setTerm({ payment_term_days: Number(e.target.value) })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="c_notice">Okres wypowiedzenia (dni)</Label>
                    <Input id="c_notice" type="number" min="0" value={terms.notice_period_days} onChange={(e) => setTerm({ notice_period_days: Number(e.target.value) })} />
                  </div>
                </div>
              </div>

              {groups.map(({ source, items }) =>
                items.length ? (
                  <div key={source}>
                    <p className="mb-2 text-sm font-medium text-slate-700">{SOURCE_LABELS[source]}</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {items.map((v) => (
                        <div key={v.key} className="space-y-1.5">
                          <Label htmlFor={`v_${v.key}`}>
                            {v.label}
                            {v.required && <span className="text-red-700"> *</span>}
                          </Label>
                          <Input id={`v_${v.key}`} value={values[v.key] ?? ""} onChange={(e) => setValues((prev) => ({ ...prev, [v.key]: e.target.value }))} />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null
              )}

              <div>
                <p className="mb-2 text-sm font-medium text-slate-700">Odbiorca</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="r_name">Nazwa odbiorcy</Label>
                    <Input id="r_name" value={recipient.name} onChange={(e) => setRecipient({ ...recipient, name: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="r_email">E-mail (link do akceptacji)</Label>
                    <Input id="r_email" type="email" value={recipient.email} onChange={(e) => setRecipient({ ...recipient, email: e.target.value })} />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {previewIsCurrent && preview.missing.length > 0 && (
                <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>Uzupełnij przed wysyłką: {preview.missing.join(", ")}. Dane organizacji można też zapisać na stałe w zakładce „Kontakt”.</span>
                </div>
              )}
              {previewIsCurrent ? (
                // body_html jest generowany i escapowany po stronie serwera.
                <div className="document-body max-h-[60vh] overflow-y-auto rounded-lg border p-4" dangerouslySetInnerHTML={{ __html: preview.body_html }} />
              ) : (
                <div className="flex h-48 items-center justify-center rounded-lg border border-dashed text-sm text-slate-500">
                  {preview ? "Dane zmieniły się – odśwież podgląd." : "Kliknij „Podgląd”, aby zobaczyć treść umowy."}
                </div>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Anuluj</Button>
          <Button variant="outline" disabled={!payload} isLoading={loadingPreview} onClick={loadPreview}>
            <Eye className="h-4 w-4" /> Podgląd
          </Button>
          <Button variant="outline" disabled={!previewIsCurrent || preview.missing.length > 0} isLoading={issuing} onClick={() => issue(false)}>
            Zapisz szkic
          </Button>
          <Button disabled={!canSend} isLoading={issuing} onClick={() => issue(true)}>
            <Send className="h-4 w-4" /> Wyślij
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
