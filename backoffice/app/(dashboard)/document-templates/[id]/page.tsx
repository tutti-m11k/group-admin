"use client";

import { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, Save } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  getDocumentTemplate,
  getDocumentTemplateVersions,
  getDocumentVariableCatalog,
  previewDocumentTemplate,
  updateDocumentTemplate,
} from "@/core/api/backoffice";
import type { DocumentTemplate, DocumentVariableCatalogEntry, DocumentVariableSpec, TemplatePreviewResult } from "@/core/types";
import { useHasRole } from "@/core/utils/use-roles";

const SOURCE_LABELS: Record<string, string> = {
  organization: "Organizacja",
  platform: "Platforma",
  contract: "Warunki umowy",
  system: "System",
};

export default function DocumentTemplateEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const canEdit = useHasRole(["SUPER_ADMIN"]);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const [template, setTemplate] = useState<DocumentTemplate | null>(null);
  const [versions, setVersions] = useState<DocumentTemplate[]>([]);
  const [catalog, setCatalog] = useState<DocumentVariableCatalogEntry[]>([]);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [schema, setSchema] = useState<Record<string, DocumentVariableSpec>>({});
  const [customVariable, setCustomVariable] = useState("");
  const [preview, setPreview] = useState<TemplatePreviewResult | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getDocumentTemplate(id)
      .then((t) => {
        setTemplate(t);
        setName(t.name);
        setBody(t.body_markdown);
        setIsActive(t.is_active);
        setSchema(t.variables_schema || {});
      })
      .catch((e) => toast.error(e.message || "Nie udało się pobrać szablonu."));
    getDocumentTemplateVersions(id).then(setVersions).catch(() => setVersions([]));
    getDocumentVariableCatalog().then(setCatalog).catch(() => setCatalog([]));
  }, [id]);

  // Podgląd odświeżany z opóźnieniem, żeby nie strzelać do API przy każdym znaku.
  useEffect(() => {
    if (!template) return;
    const timer = setTimeout(() => {
      previewDocumentTemplate({ body_markdown: body, variables_schema: schema })
        .then(setPreview)
        .catch(() => setPreview(null));
    }, 400);
    return () => clearTimeout(timer);
  }, [template, body, schema]);

  const readOnly = !canEdit || !template?.is_current;
  const usedVariables = preview?.variables ?? template?.variables ?? [];
  const catalogByKey = Object.fromEntries(catalog.map((c) => [c.key, c]));
  const dirty =
    !!template &&
    (name !== template.name || body !== template.body_markdown || isActive !== template.is_active || JSON.stringify(schema) !== JSON.stringify(template.variables_schema || {}));

  const insertVariable = (key: string) => {
    if (!key || readOnly) return;
    const placeholder = `{{${key}}}`;
    const el = bodyRef.current;
    const start = el?.selectionStart ?? body.length;
    const end = el?.selectionEnd ?? body.length;
    setBody(body.slice(0, start) + placeholder + body.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + placeholder.length, start + placeholder.length);
    });
  };

  const setSpec = (key: string, patch: Partial<DocumentVariableSpec>) =>
    setSchema((prev) => ({ ...prev, [key]: { ...(prev[key] ?? { required: true }), ...patch } }));

  const save = async () => {
    if (!template) return;
    setSaving(true);
    try {
      const saved = await updateDocumentTemplate(template.id, { name, body_markdown: body, is_active: isActive, variables_schema: schema });
      if (saved.created_new_version) {
        toast.success(`Zapisano jako nową wersję v${saved.version}. Wysłane umowy zachowują poprzednią treść.`);
        router.replace(`/document-templates/${saved.id}`);
        return;
      }
      toast.success("Szablon zapisany.");
      setTemplate(saved);
    } catch (e: any) {
      toast.error(e.message || "Nie udało się zapisać szablonu.");
    } finally {
      setSaving(false);
    }
  };

  if (!template) {
    return <Skeleton className="h-96" />;
  }

  return (
    <div>
      <Button variant="ghost" size="sm" className="mb-4" onClick={() => router.push("/document-templates")}>
        <ArrowLeft className="h-4 w-4" /> Wróć do szablonów
      </Button>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{template.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Wersja {template.version} · wysłane umowy: {template.sent_count}
          </p>
        </div>
        {!readOnly && (
          <Button onClick={save} isLoading={saving} disabled={!dirty || name.trim().length < 2 || !body.trim()}>
            <Save className="h-4 w-4" /> Zapisz
          </Button>
        )}
      </div>

      {!template.is_current && (
        <div className="mb-4 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>To archiwalna wersja szablonu (tylko do odczytu). Edytuj aktualną wersję.</span>
        </div>
      )}
      {template.is_current && template.sent_count > 0 && canEdit && (
        <div className="mb-4 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Szablon został użyty w {template.sent_count} wysłanych umowach. Zmiana treści, nazwy lub zmiennych utworzy wersję v{template.version + 1}.</span>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="template_name">Nazwa</Label>
                  <Input id="template_name" value={name} disabled={readOnly} onChange={(e) => setName(e.target.value)} />
                </div>
                <label className="flex items-center gap-2 pb-2 text-sm">
                  <Switch checked={isActive} disabled={readOnly} onCheckedChange={setIsActive} /> Aktywny
                </label>
              </div>

              {!readOnly && (
                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[220px] flex-1 space-y-1.5">
                    <Label>Wstaw zmienną</Label>
                    <Select value="" onValueChange={insertVariable}>
                      <SelectTrigger><SelectValue placeholder="Wybierz zmienną..." /></SelectTrigger>
                      <SelectContent>
                        {catalog.map((c) => (
                          <SelectItem key={c.key} value={c.key}>
                            {SOURCE_LABELS[c.source] ?? c.source}: {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="custom_variable">Własna zmienna</Label>
                    <Input id="custom_variable" className="w-44" placeholder="custom.numer_zamowienia" value={customVariable} onChange={(e) => setCustomVariable(e.target.value)} />
                  </div>
                  <Button
                    variant="outline"
                    disabled={!/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/.test(customVariable)}
                    onClick={() => { insertVariable(customVariable); setCustomVariable(""); }}
                  >
                    Wstaw
                  </Button>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="template_body">Treść (Markdown)</Label>
                <Textarea
                  id="template_body"
                  ref={bodyRef}
                  rows={26}
                  className="font-mono text-xs"
                  value={body}
                  readOnly={readOnly}
                  onChange={(e) => setBody(e.target.value)}
                />
                <p className="text-xs text-slate-500">
                  Obsługiwane: # nagłówki, akapity, listy - i 1., --- linia, **pogrubienie**, *kursywa*. Wartości zmiennych są wstawiane jako zwykły tekst.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Zmienne w treści</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 p-5 pt-0">
              {usedVariables.length === 0 ? (
                <p className="text-sm text-slate-500">Treść nie zawiera zmiennych.</p>
              ) : (
                usedVariables.map((key) => (
                  <div key={key} className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                    <code className="truncate text-xs text-slate-700">{`{{${key}}}`}</code>
                    <Input
                      className="h-8"
                      placeholder={catalogByKey[key]?.label ?? "Etykieta w formularzu"}
                      value={schema[key]?.label ?? ""}
                      disabled={readOnly}
                      onChange={(e) => setSpec(key, { label: e.target.value || null })}
                    />
                    <label className="flex items-center gap-2 text-xs text-slate-600">
                      <Switch checked={schema[key]?.required ?? true} disabled={readOnly} onCheckedChange={(v) => setSpec(key, { required: v })} /> wymagana
                    </label>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {versions.length > 1 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Wersje</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2 p-5 pt-0">
                {versions.map((v) => (
                  <Button key={v.id} size="sm" variant={v.id === template.id ? "default" : "outline"} onClick={() => router.push(`/document-templates/${v.id}`)}>
                    v{v.version} {v.is_current && <Badge variant="success" className="ml-1">aktualna</Badge>}
                  </Button>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <Card className="h-fit xl:sticky xl:top-4">
          <CardHeader>
            <CardTitle className="text-base">Podgląd (przykładowe dane)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 p-5 pt-0">
            {preview?.invalid?.length ? (
              <p className="text-sm text-red-700">Nieprawidłowe zmienne: {preview.invalid.join(", ")}</p>
            ) : null}
            {preview?.missing?.length ? (
              <p className="text-xs text-slate-500">Bez wartości w podglądzie: {preview.missing.join(", ")}</p>
            ) : null}
            {preview ? (
              // body_html jest generowany i escapowany po stronie serwera (services/document_templates/rich_text.py).
              <div className="document-body max-h-[75vh] overflow-y-auto rounded-lg border p-4" dangerouslySetInnerHTML={{ __html: preview.body_html }} />
            ) : (
              <Skeleton className="h-64" />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
