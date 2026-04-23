"use client";

import { moneyFromCents } from "@/lib/format";
import { useCallback, useEffect, useState } from "react";

type Budget = {
  id: string;
  yearMonth: number;
  limitCents: number;
  category: { id: string; name: string; color: string };
};

export default function BudgetsPage() {
  const [ym, setYm] = useState(() => {
    const d = new Date();
    return d.getFullYear() * 100 + (d.getMonth() + 1);
  });
  const [list, setList] = useState<Budget[]>([]);
  const [cats, setCats] = useState<{ id: string; name: string }[]>([]);
  const load = useCallback(async () => {
    const [b, c] = await Promise.all([
      fetch(`/api/budgets?yearMonth=${ym}`, { credentials: "include" }).then((r) => r.json()),
      fetch("/api/categories", { credentials: "include" }).then((r) => r.json()),
    ]);
    setList(b);
    setCats(c);
  }, [ym]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Budgets</h1>
          <p className="text-slate-400 text-sm mt-1">Monthly limit per category</p>
        </div>
        <label className="text-xs text-slate-500">
          Month
          <input
            type="month"
            className="block mt-1 rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-slate-100"
            value={`${String(Math.floor(ym / 100)).padStart(4, "0")}-${String(ym % 100).padStart(2, "0")}`}
            onChange={(e) => {
              const [y, m] = e.target.value.split("-").map(Number);
              if (y && m) setYm(y * 100 + m);
            }}
          />
        </label>
      </div>
      <ul className="space-y-2">
        {list.map((b) => (
          <li
            key={b.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 px-3 py-2"
          >
            <span className="text-slate-200">{b.category.name}</span>
            <span className="font-mono text-emerald-400">{moneyFromCents(b.limitCents)}</span>
            <button
              type="button"
              className="text-rose-400 text-xs"
              onClick={async () => {
                if (!confirm("Remove budget?")) return;
                await fetch(`/api/budgets/${b.id}`, { method: "DELETE", credentials: "include" });
                void load();
              }}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
      <form
        className="rounded-xl border border-slate-800 p-4 space-y-2 max-w-md"
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const categoryId = fd.get("categoryId") as string;
          const dollars = parseFloat((fd.get("limit") as string) || "0");
          const limitCents = Math.round(dollars * 100);
          if (!categoryId || !limitCents) return;
          const r = await fetch("/api/budgets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ categoryId, yearMonth: ym, limitCents }),
          });
          if (r.ok) void load();
        }}
      >
        <h2 className="text-sm text-slate-300">Add budget for selected month</h2>
        <div className="flex flex-wrap gap-2 items-end">
          <select
            name="categoryId"
            className="rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm"
            required
          >
            <option value="">Category</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            name="limit"
            type="number"
            step="0.01"
            min="0.01"
            className="rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm w-32"
            placeholder="Limit $"
            required
          />
          <button type="submit" className="rounded-lg bg-sky-600 text-white px-3 py-2 text-sm">
            Add
          </button>
        </div>
      </form>
    </div>
  );
}
