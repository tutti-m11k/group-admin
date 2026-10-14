"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Ban, CalendarRange, Download, FilePlus2, Send } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { IssuedDocumentStatusBadge } from "@/components/status-badges";
import { ContractGeneratorDialog } from "@/components/contract-generator-dialog";
import { documentPdfUrl, getTenantDocuments, resendDocument, revokeDocument } from "@/core/api/backoffice";
import type { ContractTerms, IssuedDocument } from "@/core/types";

const d = (v?: string | null) => (v ? new Date(v).toLocaleDateString("pl-PL") : "—");
const dt = (v?: string | null) => (v ? new Date(v).toLocaleString("pl-PL") : "—");

const OPEN = ["draft", "sent", "viewed"];

interface Props {
  tenantId: string;
  canManage: boolean;
  onGenerateSchedule: (terms: ContractTerms) => void;
}

export function TenantDocumentsPanel({ tenantId, canManage, onGenerateSchedule }: Props) {
  const [documents, setDocuments] = useState<IssuedDocument[] | null>(null);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [generatorKey, setGeneratorKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toRevoke, setToRevoke] = useState<IssuedDocument | null>(null);
  const [resentUrl, setResentUrl] = useState<string | null>(null);

  const load = () => {
    getTenantDocuments(tenantId)
      .then(setDocuments)
      .catch((e) => toast.error(e.message || "Nie udało się pobrać umów."));
  };
  useEffect(load, [tenantId]);

  const resend = async (doc: IssuedDocument) => {
    setBusyId(doc.id);
    try {
      const result = await resendDocument(doc.id);
      toast.success(`Wysłano nowy link na ${doc.recipient_email}. Poprzedni link przestał działać.`);
      setResentUrl(result.access_url);
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się wysłać umowy.");
    } finally {
      setBusyId(null);
    }
  };

  const revoke = async () => {
    if (!toRevoke) return;
    setBusyId(toRevoke.id);
    try {
      await revokeDocument(toRevoke.id);
      toast.success("Umowa unieważniona – link przestał działać.");
      setToRevoke(null);
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się unieważnić umowy.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      {canManage && (
        <div className="mb-3 flex justify-end">
          <Button onClick={() => { setGeneratorKey((k) => k + 1); setGeneratorOpen(true); }}>
            <FilePlus2 className="h-4 w-4" /> Wygeneruj umowę
          </Button>
        </div>
      )}

      {resentUrl && (
        <div className="mb-3 rounded-lg border bg-slate-50 p-3 text-sm">
          Nowy link do akceptacji: <code className="break-all text-xs">{resentUrl}</code>
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          {!documents ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : documents.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">Brak wystawionych umów.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Umowa</TableHead>
                  <TableHead>Odbiorca</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Przebieg</TableHead>
                  <TableHead className="text-right">Akcje</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.map((doc) => {
                  const revocable = canManage && !doc.revoked_at && OPEN.includes(doc.status);
                  const sendable = canManage && !doc.revoked_at && (OPEN.includes(doc.status) || doc.status === "expired");
                  return (
                    <TableRow key={doc.id}>
                      <TableCell>
                        <span className="block font-medium text-slate-800">{doc.title}</span>
                        <span className="text-xs text-slate-500">
                          nr {doc.id}
                          {doc.template_version ? ` · szablon v${doc.template_version}` : ""} · SHA-256 {doc.content_hash.slice(0, 12)}…
                        </span>
                      </TableCell>
                      <TableCell className="text-sm">
                        <span className="block">{doc.recipient_name}</span>
                        <span className="text-xs text-slate-500">{doc.recipient_email}</span>
                      </TableCell>
                      <TableCell>
                        <IssuedDocumentStatusBadge status={doc.status} revoked={!!doc.revoked_at} />
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {doc.accepted_at ? (
                          <>
                            Zaakceptował(a) {doc.accepted_by_name}
                            {doc.accepted_by_position ? `, ${doc.accepted_by_position}` : ""}
                            <span className="block">{dt(doc.accepted_at)} · IP {doc.accepted_by_ip || "—"}</span>
                          </>
                        ) : doc.rejected_at ? (
                          <>
                            Odrzucono {dt(doc.rejected_at)}
                            {doc.rejection_reason && <span className="block text-slate-700">„{doc.rejection_reason}”</span>}
                          </>
                        ) : doc.revoked_at ? (
                          <>Unieważniono {dt(doc.revoked_at)}</>
                        ) : doc.sent_at ? (
                          <>
                            Wysłano {d(doc.sent_at)}
                            {doc.viewed_at && ` · link otwarty ${d(doc.viewed_at)}`}
                            <span className="block">Link ważny do {d(doc.expires_at)}</span>
                          </>
                        ) : (
                          <>Utworzono {d(doc.created_at)}</>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          {canManage && doc.status === "accepted" && doc.contract_terms && (
                            <Button size="sm" onClick={() => onGenerateSchedule(doc.contract_terms!)}>
                              <CalendarRange className="h-4 w-4" /> Wygeneruj harmonogram płatności
                            </Button>
                          )}
                          {canManage && (
                            <Button size="sm" variant="outline" asChild>
                              <a href={documentPdfUrl(doc.id)} target="_blank" rel="noopener noreferrer">
                                <Download className="h-4 w-4" /> PDF
                              </a>
                            </Button>
                          )}
                          {sendable && (
                            <Button size="sm" variant="outline" isLoading={busyId === doc.id} onClick={() => resend(doc)}>
                              <Send className="h-4 w-4" /> {doc.status === "draft" ? "Wyślij" : "Wyślij ponownie"}
                            </Button>
                          )}
                          {revocable && (
                            <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setToRevoke(doc)}>
                              <Ban className="h-4 w-4" /> Unieważnij
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ContractGeneratorDialog key={generatorKey} tenantId={tenantId} open={generatorOpen} onOpenChange={setGeneratorOpen} onIssued={load} />

      <Dialog open={!!toRevoke} onOpenChange={(v) => !v && setToRevoke(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unieważnić umowę?</DialogTitle>
            <DialogDescription>
              Link wysłany do {toRevoke?.recipient_email} przestanie działać, a umowy nie będzie można już zaakceptować. Operacji nie da się cofnąć.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToRevoke(null)}>Anuluj</Button>
            <Button variant="destructive" isLoading={!!toRevoke && busyId === toRevoke.id} onClick={revoke}>Unieważnij</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
