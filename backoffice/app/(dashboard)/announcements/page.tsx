"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AnnouncementLevelBadge } from "@/components/status-badges";
import { createAnnouncement, deleteAnnouncement, getAnnouncements, updateAnnouncement } from "@/core/api/backoffice";
import type { AnnouncementLevel, AnnouncementTarget, SystemAnnouncement } from "@/core/types";

const TARGET_LABEL: Record<AnnouncementTarget, string> = {
  ALL: "Wszystkie organizacje",
  PRO_ONLY: "Aktywne organizacje",
  SPECIFIC: "Wybrane organizacje",
};

const dt = (v: string) => new Date(v).toLocaleString("pl-PL");

export default function AnnouncementsPage() {
  const [items, setItems] = useState<SystemAnnouncement[] | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [level, setLevel] = useState<AnnouncementLevel>("INFO");
  const [target, setTarget] = useState<AnnouncementTarget>("ALL");

  const load = () =>
    getAnnouncements()
      .then(setItems)
      .catch((e) => toast.error(e.message || "Nie udało się pobrać ogłoszeń."));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setTitle("");
    setContent("");
    setLevel("INFO");
    setTarget("ALL");
  };

  const submit = async () => {
    if (!title.trim() || !content.trim()) return;
    setSaving(true);
    try {
      await createAnnouncement({
        title: title.trim(),
        content: content.trim(),
        banner_level: level,
        target_tenant_type: target,
        is_active: true,
      });
      toast.success("Ogłoszenie opublikowane.");
      setOpen(false);
      resetForm();
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się utworzyć ogłoszenia.");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (a: SystemAnnouncement) => {
    try {
      await updateAnnouncement(a.id, { is_active: !a.is_active });
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się zaktualizować ogłoszenia.");
    }
  };

  const remove = async (a: SystemAnnouncement) => {
    try {
      await deleteAnnouncement(a.id);
      toast.success("Ogłoszenie usunięte.");
      load();
    } catch (e: any) {
      toast.error(e.message || "Nie udało się usunąć ogłoszenia.");
    }
  };

  return (
    <div>
      <PageHeader
        title="Ogłoszenia Systemowe"
        description="Globalne komunikaty widoczne w panelach organizacji."
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4" /> Nowe ogłoszenie</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nowe ogłoszenie</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="title">Tytuł</Label>
                  <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="content">Treść</Label>
                  <Textarea id="content" rows={4} value={content} onChange={(e) => setContent(e.target.value)} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Poziom</Label>
                    <Select value={level} onValueChange={(v) => setLevel(v as AnnouncementLevel)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="INFO">Info</SelectItem>
                        <SelectItem value="WARNING">Ostrzeżenie</SelectItem>
                        <SelectItem value="CRITICAL">Krytyczne</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Odbiorcy</Label>
                    <Select value={target} onValueChange={(v) => setTarget(v as AnnouncementTarget)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">Wszystkie organizacje</SelectItem>
                        <SelectItem value="PRO_ONLY">Aktywne organizacje</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>Anuluj</Button>
                <Button isLoading={saving} onClick={submit} disabled={!title.trim() || !content.trim()}>Opublikuj</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      {!items ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card><CardContent className="p-6 text-center text-sm text-slate-500">Brak ogłoszeń.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <Card key={a.id}>
              <CardContent className="flex items-start justify-between gap-4 p-5">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-slate-900">{a.title}</h3>
                    <AnnouncementLevelBadge level={a.banner_level} />
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{a.content}</p>
                  <p className="mt-2 text-xs text-slate-400">
                    {TARGET_LABEL[a.target_tenant_type]} · opublikowano {dt(a.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Switch checked={a.is_active} onCheckedChange={() => toggleActive(a)} />
                    <span className="text-xs text-slate-500">{a.is_active ? "Aktywne" : "Wyłączone"}</span>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => remove(a)}>
                    <Trash2 className="h-4 w-4 text-slate-400" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
