"use client";

import { moneyFromCents } from "@/lib/format";
import { useCallback, useEffect, useState } from "react";

type Acc = {
  id: string;
  name: string;
  type: string;
  openingBalanceCents: number;
  balanceCents: number;
  currency: string;
};

const types = ["CHECKING", "SAVINGS", "CREDIT_CARD"] as const;

export default function AccountsPage() {
  const [list, setList] = useState<Acc[]>([]);
  const load = useCallback(async () => {
    const r = await fetch("/api/accounts", { credentials: "include" });
    if (r.ok) setList(await r.json());
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold text-white">Accounts</h1>
        <p className="text-slate-400 text-sm mt-1">Running balances from transactions + opening</p>
      </div>
      <ul className="space-y-3">
        {list.map((a) => (
          <li
            key={a.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3"
          >
            <div>
              <p className="text-white font-medium">{a.name}</p>
              <p className="text-xs text-slate-500">{a.type.replace("_", " ")}</p>
            </div>
            <p className="text-lg font-mono text-emerald-400">{moneyFromCents(a.balanceCents)}</p>
          </li>
        ))}
      </ul>
      <NewAccount onCreated={() => void load()} />
    </div>
  );
}

function NewAccount({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState("");
  const [type, setType] = useState<string>("CHECKING");
  const [open, setOpen] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <form
      className="rounded-xl border border-slate-800 bg-slate-900/30 p-4 space-y-3 max-w-md"
      onSubmit={async (e) => {
        e.preventDefault();
        setMsg(null);
        const c = open === "" ? 0 : Math.round(parseFloat(open) * 100);
        if (Number.isNaN(c)) {
          setMsg("Invalid amount");
          return;
        }
        const r = await fetch("/api/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ name, type, openingBalanceCents: c }),
        });
        if (!r.ok) {
          setMsg("Failed");
          return;
        }
        setName("");
        setOpen("");
        onCreated();
      }}
    >
      <h2 className="text-sm font-medium text-slate-300">Add account</h2>
      <input
        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm"
        placeholder="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <select
        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm"
        value={type}
        onChange={(e) => setType(e.target.value)}
      >
        {types.map((t) => (
          <option key={t} value={t}>
            {t.replace("_", " ")}
          </option>
        ))}
      </select>
      <input
        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm font-mono"
        placeholder="Opening balance (e.g. 0 or 1000.00)"
        value={open}
        onChange={(e) => setOpen(e.target.value)}
      />
      {msg && <p className="text-rose-400 text-sm">{msg}</p>}
      <button type="submit" className="rounded-lg bg-sky-600 text-white px-4 py-2 text-sm">
        Create
      </button>
    </form>
  );
}
