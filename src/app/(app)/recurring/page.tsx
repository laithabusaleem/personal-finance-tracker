"use client";

import { moneyFromCents } from "@/lib/format";
import { useCallback, useEffect, useState } from "react";

type Rec = {
  id: string;
  nextRunAt: string;
  amountCents: number;
  description: string;
  frequency: string;
  dayOfMonth: number | null;
  bankAccount: { name: string };
  category: { name: string };
  tagLinks: { tag: { name: string } }[];
};

const freqs = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const;

export default function RecurringPage() {
  const [list, setList] = useState<Rec[]>([]);
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const load = useCallback(async () => {
    const [a, c, r] = await Promise.all([
      fetch("/api/accounts", { credentials: "include" }).then((x) => x.json()),
      fetch("/api/categories", { credentials: "include" }).then((x) => x.json()),
      fetch("/api/recurring", { credentials: "include" }).then((x) => x.json()),
    ]);
    setAccounts(a);
    setCategories(c);
    setList(r);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold text-white">Recurring</h1>
        <p className="text-slate-400 text-sm mt-1">
          Scheduled items are created by the daily cron at{" "}
          <code className="text-slate-500">/api/cron/recurring</code> (protect with{" "}
          <code className="text-slate-500">CRON_SECRET</code>).
        </p>
      </div>
      <ul className="space-y-3">
        {list.map((r) => (
          <li key={r.id} className="rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3">
            <p className="text-white font-medium">{r.description}</p>
            <p className="text-sm text-slate-500">
              {r.frequency}
              {r.dayOfMonth != null ? ` · day ${r.dayOfMonth}` : ""} · {r.bankAccount.name} ·{" "}
              {r.category.name}
            </p>
            <p className="text-sm text-slate-400 mt-1">
              {moneyFromCents(r.amountCents)} — next: {r.nextRunAt.slice(0, 10)}
            </p>
            {r.tagLinks.length > 0 && (
              <p className="text-xs text-slate-600 mt-1">{r.tagLinks.map((t) => t.tag.name).join(", ")}</p>
            )}
          </li>
        ))}
      </ul>
      <form
        className="rounded-xl border border-slate-800 p-4 space-y-3 max-w-lg"
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const body = {
            bankAccountId: fd.get("bankAccountId") as string,
            categoryId: fd.get("categoryId") as string,
            amountCents: Math.round(parseFloat((fd.get("amount") as string) || "0") * 100),
            description: fd.get("description") as string,
            frequency: fd.get("frequency") as string,
            dayOfMonth: fd.get("dayOfMonth") ? parseInt(fd.get("dayOfMonth") as string, 10) : null,
            startDate: (fd.get("startDate") as string) || new Date().toISOString().slice(0, 10),
            nextRunAt: (fd.get("nextRunAt") as string) || (fd.get("startDate") as string),
          };
          if (!body.amountCents) return;
          const r = await fetch("/api/recurring", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(body),
          });
          if (r.ok) void load();
        }}
      >
        <h2 className="text-sm text-slate-300">Add recurring rule</h2>
        <select
          name="bankAccountId"
          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm"
          required
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <select
          name="categoryId"
          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm"
          required
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          name="amount"
          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm font-mono"
          placeholder="Amount (e.g. -99.00)"
          required
        />
        <input
          name="description"
          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm"
          placeholder="Description"
          required
        />
        <select
          name="frequency"
          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm"
        >
          {freqs.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
        <input
          name="dayOfMonth"
          type="number"
          min={1}
          max={28}
          className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm"
          placeholder="Day of month (1–28, optional for monthly)"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            name="startDate"
            type="date"
            className="rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm"
            defaultValue={new Date().toISOString().slice(0, 10)}
          />
          <input
            name="nextRunAt"
            type="date"
            className="rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm"
            defaultValue={new Date().toISOString().slice(0, 10)}
          />
        </div>
        <button type="submit" className="rounded-lg bg-sky-600 text-white px-4 py-2 text-sm">
          Add rule
        </button>
      </form>
    </div>
  );
}
