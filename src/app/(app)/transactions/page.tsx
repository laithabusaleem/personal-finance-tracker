"use client";

import { moneyFromCents, parseDollarsToCents } from "@/lib/format";
import { useCallback, useEffect, useState } from "react";

type Row = {
  id: string;
  date: string;
  amountCents: number;
  description: string;
  bankAccount: { id: string; name: string; type: string };
  category: { id: string; name: string } | null;
  tags: { tag: { id: string; name: string } }[];
};

export default function TransactionsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [tags, setTags] = useState<{ id: string; name: string }[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [accountId, setAccountId] = useState("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const loadRefs = useCallback(async () => {
    const [a, c, t] = await Promise.all([
      fetch("/api/accounts", { credentials: "include" }).then((r) => r.json()),
      fetch("/api/categories", { credentials: "include" }).then((r) => r.json()),
      fetch("/api/tags", { credentials: "include" }).then((r) => r.json()),
    ]);
    setAccounts(a);
    setCategories(c);
    setTags(t);
  }, []);

  const load = useCallback(async () => {
    const p = new URLSearchParams();
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    if (accountId) p.set("accountId", accountId);
    if (q) p.set("q", q);
    const r = await fetch(`/api/transactions?${p}`, { credentials: "include" });
    if (r.ok) setRows(await r.json());
  }, [from, to, accountId, q]);

  useEffect(() => {
    void loadRefs();
  }, [loadRefs]);

  useEffect(() => {
    void load();
  }, [load]);

  function exportCsv() {
    const p = new URLSearchParams();
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    if (accountId) p.set("accountId", accountId);
    if (q) p.set("q", q);
    window.open(`/api/transactions/export?${p}`, "_blank");
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Transactions</h1>
          <p className="text-slate-400 text-sm mt-1">Filter, export, and manage</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="rounded-lg bg-sky-600 hover:bg-sky-500 text-white px-4 py-2 text-sm"
          >
            Add
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="rounded-lg border border-slate-700 text-slate-200 px-4 py-2 text-sm hover:bg-slate-800"
          >
            Export CSV
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 items-end rounded-xl border border-slate-800 bg-slate-900/50 p-4">
        <label className="text-xs text-slate-500">
          From
          <input
            type="date"
            className="block mt-1 rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label className="text-xs text-slate-500">
          To
          <input
            type="date"
            className="block mt-1 rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <label className="text-xs text-slate-500">
          Account
          <select
            className="block mt-1 rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100 min-w-[140px]"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          >
            <option value="">All</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-slate-500 flex-1 min-w-[160px]">
          Search
          <input
            className="block mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Description"
          />
        </label>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
        >
          Apply
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-900/80 text-slate-400">
            <tr>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Account</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2 text-right">Amount</th>
              <th className="px-3 py-2">Description</th>
              <th className="px-3 py-2">Tags</th>
              <th className="px-3 py-2 w-24" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-slate-800/80">
                <td className="px-3 py-2 text-slate-300 whitespace-nowrap">
                  {r.date.slice(0, 10)}
                </td>
                <td className="px-3 py-2 text-slate-400">{r.bankAccount.name}</td>
                <td className="px-3 py-2 text-slate-400">{r.category?.name ?? "—"}</td>
                <td
                  className={`px-3 py-2 text-right font-mono ${
                    r.amountCents >= 0 ? "text-emerald-400" : "text-rose-300"
                  }`}
                >
                  {moneyFromCents(r.amountCents)}
                </td>
                <td className="px-3 py-2 text-slate-200 max-w-xs truncate" title={r.description}>
                  {r.description}
                </td>
                <td className="px-3 py-2 text-slate-500 text-xs">
                  {r.tags.map((x) => x.tag.name).join(", ")}
                </td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setEditing(r)}
                    className="text-sky-400 hover:underline"
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-4 text-slate-500 text-sm">No transactions match.</p>}
      </div>

      {showAdd && (
        <TransactionForm
          accounts={accounts}
          categories={categories}
          tags={tags}
          onClose={() => setShowAdd(false)}
          onSave={async (body) => {
            const r = await fetch("/api/transactions", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify(body),
            });
            if (!r.ok) return;
            setShowAdd(false);
            void load();
          }}
        />
      )}

      {editing && (
        <TransactionForm
          accounts={accounts}
          categories={categories}
          tags={tags}
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={async (body) => {
            const r = await fetch(`/api/transactions/${editing.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify(body),
            });
            if (!r.ok) return;
            setEditing(null);
            void load();
          }}
          onDelete={async () => {
            if (!confirm("Delete this transaction?")) return;
            await fetch(`/api/transactions/${editing.id}`, { method: "DELETE", credentials: "include" });
            setEditing(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function TransactionForm({
  accounts,
  categories,
  tags,
  initial,
  onClose,
  onSave,
  onDelete,
}: {
  accounts: { id: string; name: string }[];
  categories: { id: string; name: string }[];
  tags: { id: string; name: string }[];
  initial?: Row;
  onClose: () => void;
  onSave: (b: {
    bankAccountId: string;
    categoryId: string | null;
    date: string;
    amountCents: number;
    description: string;
    tagIds: string[];
  }) => void | Promise<void>;
  onDelete?: () => void | Promise<void>;
}) {
  const [bankAccountId, setBank] = useState(initial?.bankAccount.id ?? accounts[0]?.id ?? "");
  const [categoryId, setCat] = useState(initial?.category?.id ?? "");
  const [date, setDate] = useState(initial ? initial.date.slice(0, 10) : new Date().toISOString().slice(0, 10));
  const [desc, setDesc] = useState(initial?.description ?? "");
  const [amount, setAmount] = useState(
    initial ? (initial.amountCents / 100).toFixed(2) : "",
  );
  const [selTags, setSelTags] = useState<Set<string>>(
    () => new Set(initial?.tags.map((t) => t.tag.id) ?? []),
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-medium text-white">{initial ? "Edit" : "New"} transaction</h2>
        <div className="grid gap-3 text-sm">
          <label className="text-slate-500">
            Account
            <select
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-slate-100"
              value={bankAccountId}
              onChange={(e) => setBank(e.target.value)}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-slate-500">
            Date
            <input
              type="date"
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-slate-100"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className="text-slate-500">
            Category
            <select
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-slate-100"
              value={categoryId}
              onChange={(e) => setCat(e.target.value)}
            >
              <option value="">—</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-slate-500">
            Amount (signed: + inflow / - outflow for checking; + charge for credit)
            <input
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-slate-100 font-mono"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="-42.00"
            />
          </label>
          <label className="text-slate-500">
            Description
            <input
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-slate-100"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </label>
          <div>
            <p className="text-xs text-slate-500 mb-1">Tags</p>
            <div className="flex flex-wrap gap-2">
              {tags.map((t) => (
                <label key={t.id} className="flex items-center gap-1 text-slate-300 text-xs">
                  <input
                    type="checkbox"
                    checked={selTags.has(t.id)}
                    onChange={() => {
                      setSelTags((s) => {
                        const n = new Set(s);
                        if (n.has(t.id)) n.delete(t.id);
                        else n.add(t.id);
                        return n;
                      });
                    }}
                  />
                  {t.name}
                </label>
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-between gap-2 pt-2">
          <div className="flex gap-2">
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete()}
                className="rounded-lg border border-rose-800 text-rose-400 px-4 py-2 text-sm"
              >
                Delete
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-700 px-4 py-2 text-sm">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const c = parseDollarsToCents(amount);
                if (c === null) return;
                void onSave({
                  bankAccountId,
                  categoryId: categoryId || null,
                  date,
                  amountCents: c,
                  description: desc,
                  tagIds: [...selTags],
                });
              }}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm text-white"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
