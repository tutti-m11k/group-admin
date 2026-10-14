"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createDocumentTemplate, getDocumentTemplates } from "@/core/api/backoffice";
import type { DocumentTemplate } from "@/core/types";
import { useHasRole } from "@/core/utils/use-roles";

const dt = (v: string) => new Date(v).toLocaleString("pl-PL");

const KIND_LABELS: Record<string, string> = {
  b2b_service: "Umowa B2B z organizacją",
  performer_engagement: "Umowa z wykonawcą",
};

const STARTER_BODY = `# Tytuł umowy

zawarta w dniu {{today}} pomiędzy **{{platform.legal_name}}** a **{{organization.legal_name}}**.

## § 1. Przedmiot umowy

1. ...
`;

export default function DocumentTemplatesPage() {
  const router = useRouter();
  const canEdit = useHasRole(["SUPER_ADMIN"]);
  const [templates, setTemplates] = useState<DocumentTemplate[] | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    getDocumentTemplates()
      .then(setTemplates)
      .catch((e) => toast.error(e.message || "Nie udało się pobrać szablonów."));
  }, []);

  const create = async () => {
    setCreating(true);
    try {
      const created = await createDocumentTemplate({ name: newName, body_markdown: STARTER_BODY, kind: "b2b_service" });
      toast.success("Szablon utworzony.");
      router.push(`/document-templates/${created.id}`);
    } catch (e: any) {
      toast.error(e.message || "Nie udało się utworzyć szablonu.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader title="Szablony umów" description="Treść umów w Markdown ze zmiennymi. Edycja szablonu użytego w wysłanej umowie tworzy nową wersję." />
        {canEdit && (
          <Button onClick={() => { setNewName(""); setCreateOpen(true); }}>
            <Plus className="h-4 w-4" /> Nowy szablon
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {!templates ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : templates.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">Brak szablonów.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nazwa</TableHead>
                  <TableHead>Rodzaj</TableHead>
                  <TableHead>Wersja</TableHead>
                  <TableHead>Wysłane umowy</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Zmieniono</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {templates.map((t) => (
                  <TableRow key={t.id} className="cursor-pointer" onClick={() => router.push(`/document-templates/${t.id}`)}>
                    <TableCell className="font-medium text-slate-800">{t.name}</TableCell>
                    <TableCell className="text-sm text-slate-500">{KIND_LABELS[t.kind] ?? t.kind}</TableCell>
                    <TableCell>v{t.version}</TableCell>
                    <TableCell>{t.sent_count}</TableCell>
                    <TableCell>
                      <Badge variant={t.is_active ? "success" : "secondary"}>{t.is_active ? "Aktywny" : "Nieaktywny"}</Badge>
                    </TableCell>
                    <TableCell className="text-sm text-slate-500">{dt(t.updated_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nowy szablon umowy B2B</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="template_name">Nazwa</Label>
            <Input id="template_name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="np. Umowa abonamentowa – pakiet podstawowy" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Anuluj</Button>
            <Button isLoading={creating} disabled={newName.trim().length < 2} onClick={create}>Utwórz i edytuj</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
