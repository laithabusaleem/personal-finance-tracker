"use client";

import { BudgetBars, CategoryPie, SpendTrend } from "@/components/dashboard-charts";
import { useCallback, useEffect, useState } from "react";

type DashboardData = {
  yearMonth: number;
  pie: { name: string; color: string; value: number }[];
  trend: { yearMonth: number; monthLabel: string; spend: number }[];
  budgetBars: {
    id: string;
    category: string;
    color: string;
    limit: number;
    spent: number;
    pct: number;
  }[];
};

export default function DashboardPage() {
  const [ym, setYm] = useState(() => {
    const d = new Date();
    return d.getFullYear() * 100 + (d.getMonth() + 1);
  });
  const [data, setData] = useState<DashboardData | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr(null);
    const r = await fetch(`/api/dashboard?yearMonth=${ym}`, { credentials: "include" });
    if (!r.ok) {
      setErr("Could not load dashboard");
      return;
    }
    setData((await r.json()) as DashboardData);
  }, [ym]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-8 max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Dashboard</h1>
          <p className="text-slate-400 text-sm mt-1">Spending, trends, and budgets</p>
        </div>
        <label className="flex flex-col gap-1 text-xs text-slate-500">
          Month
          <input
            type="month"
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-100 text-sm"
            value={`${String(Math.floor(ym / 100)).padStart(4, "0")}-${String(ym % 100).padStart(2, "0")}`}
            onChange={(e) => {
              const [y, m] = e.target.value.split("-").map(Number);
              if (y && m) setYm(y * 100 + m);
            }}
          />
        </label>
      </div>
      {err && <p className="text-rose-400 text-sm">{err}</p>}
      {data && (
        <div className="grid gap-8 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
            <h2 className="text-sm font-medium text-slate-300 mb-2">Spending by category</h2>
            <CategoryPie data={data.pie} />
          </section>
          <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
            <h2 className="text-sm font-medium text-slate-300 mb-2">Budget progress</h2>
            <BudgetBars data={data.budgetBars} />
          </section>
          <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 lg:col-span-2">
            <h2 className="text-sm font-medium text-slate-300 mb-2">Monthly trend (6 months)</h2>
            <SpendTrend data={data.trend} />
          </section>
        </div>
      )}
    </div>
  );
}
