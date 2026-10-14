"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, BellRing, Building2, CircleDollarSign, LifeBuoy, MailCheck, RotateCcw } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ServiceStatusBadge } from "@/components/status-badges";
import {
  getDashboardStats,
  getPushDeliveries,
  getSystemHealth,
  retryAllFailedPushDeliveries,
  retryPushDelivery,
} from "@/core/api/backoffice";
import type { DashboardStats, PushDelivery, SystemHealthCheck } from "@/core/types";

const pln = (v: number) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(v);

function StatCard({ icon: Icon, label, value, sub }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; sub?: string }) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between p-5">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
          {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100">
          <Icon className="h-5 w-5 text-slate-700" />
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [health, setHealth] = useState<SystemHealthCheck[] | null>(null);
  const [failedPushes, setFailedPushes] = useState<PushDelivery[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState<number | "all" | null>(null);

  const refresh = useCallback(async () => {
    const [s, h, deliveries] = await Promise.all([
      getDashboardStats(),
      getSystemHealth(),
      getPushDeliveries("failed", 20).catch(() => []),
    ]);
    setStats(s);
    setHealth(h);
    setFailedPushes(deliveries);
  }, []);

  useEffect(() => {
    refresh()
      .catch((e) => setError(e.message || "Nie udało się pobrać danych."))
      .finally(() => setLoading(false));
  }, [refresh]);

  const retryOne = async (id: number) => {
    setRetrying(id);
    setError(null);
    try {
      await retryPushDelivery(id);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nie udało się ponowić wysyłki.");
    } finally {
      setRetrying(null);
    }
  };

  const retryAll = async () => {
    setRetrying("all");
    setError(null);
    try {
      await retryAllFailedPushDeliveries();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nie udało się ponowić wysyłek.");
    } finally {
      setRetrying(null);
    }
  };

  return (
    <div>
      <PageHeader title="Dashboard operacyjny" description="Organizacje, angaże i zdrowie infrastruktury." />

      {error && (
        <Card className="mb-6 border-amber-200 bg-amber-50">
          <CardContent className="flex items-center gap-2 p-4 text-sm text-amber-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : stats ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={CircleDollarSign} label="Wartość zaakceptowanych angaży" value={pln(stats.global_gmv_pln)} />
          <StatCard icon={Building2} label="Aktywne organizacje" value={`${stats.active_merchants} / ${stats.total_merchants}`} />
          <StatCard icon={MailCheck} label="Zaakceptowane angaże" value={String(stats.total_ai_credits_used)} sub={`Łącznie ${pln(stats.total_ai_cost_pln)}`} />
          <StatCard icon={LifeBuoy} label="Otwarte zgłoszenia" value={String(stats.open_tickets)} />
        </div>
      ) : null}

      {stats && stats.pending_topup_requests > 0 && (
        <Card className="mt-4 border-slate-200">
          <CardContent className="flex items-center gap-3 p-4">
            <MailCheck className="h-5 w-5 text-slate-500" />
            <p className="text-sm text-slate-700">
              <span className="font-semibold">{stats.pending_topup_requests}</span> zaproszeń do angażu czeka na odpowiedź wykonawców.
            </p>
          </CardContent>
        </Card>
      )}

      {failedPushes.length > 0 && (
        <Card className="mt-4 border-red-200 bg-red-50/60">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2 text-red-900">
                <BellRing className="h-5 w-5" /> Nieudane powiadomienia push
              </CardTitle>
              <p className="mt-1 text-sm text-red-700">
                {stats?.failed_push_deliveries ?? failedPushes.length} wysyłek osiągnęło limit prób i wymaga reakcji.
              </p>
            </div>
            <Button variant="outline" onClick={retryAll} isLoading={retrying === "all"}>
              <RotateCcw /> Ponów wszystkie
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {failedPushes.slice(0, 5).map((delivery) => (
              <div key={delivery.id} className="flex items-center gap-3 rounded-md border border-red-100 bg-white p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{delivery.title}</p>
                  <p className="truncate text-xs text-red-700">
                    {delivery.error || "Brak szczegółów błędu"} · {delivery.attempt_count} prób
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => retryOne(delivery.id)} isLoading={retrying === delivery.id}>
                  Ponów
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Zdrowie infrastruktury</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-8" />
              ))}
            </div>
          ) : !health || health.length === 0 ? (
            <p className="text-center text-sm text-slate-500 py-4">Nie udało się pobrać stanu infrastruktury.</p>
          ) : (
            <div className="divide-y">
              {health.map((h) => (
                <div key={h.service} className="flex items-center justify-between py-2.5">
                  <span className="text-sm font-medium text-slate-700">{h.service}</span>
                  <div className="flex items-center gap-3">
                    {h.service === "Powiadomienia push" && (
                      <span className="text-xs text-slate-500">
                        kolejka: {h.queued ?? 0} · błędy: {h.failed ?? 0}
                      </span>
                    )}
                    {h.latency_ms !== undefined && <span className="text-xs text-slate-500">{h.latency_ms} ms</span>}
                    <ServiceStatusBadge status={h.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
