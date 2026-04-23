"use client";

import { useCallback, useEffect, useState } from "react";

export default function ImportPage() {
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([]);
  const [accountId, setAccountId] = useState("");
  const [csv, setCsv] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/accounts", { credentials: "include" });
    if (r.ok) {
      const a = await r.json() as { id: string; name: string }[];
      setAccounts(a);
      setAccountId((prev) => prev || a[0]?.id || "");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold text-white">CSV import</h1>
        <p className="text-slate-400 text-sm mt-1">
          Paste a bank export. We match columns named like Date, Amount, and Description. Rows are
          deduplicated by date, amount, account, and description.
        </p>
      </div>
      <div className="space-y-3">
        <label className="block text-xs text-slate-500">Target account</label>
        <select
          className="w-full max-w-sm rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm"
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <textarea
          className="w-full min-h-[200px] rounded border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono"
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
          placeholder={`date,amount,description
2026-01-15,-12.34,COFFEE SHOP
2026-01-16,2000.00,SALARY`}
        />
        <button
          type="button"
          disabled={loading || !accountId}
          onClick={async () => {
            setLoading(true);
            setResult(null);
            const r = await fetch("/api/transactions/import", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ bankAccountId: accountId, csv }),
            });
            setLoading(false);
            if (!r.ok) {
              const j = await r.json().catch(() => ({}));
              setResult(typeof j.error === "string" ? j.error : "Import failed");
              return;
            }
            const j = (await r.json()) as { created: number; skipped: number; rows: number };
            setResult(`Created ${j.created} rows, skipped ${j.skipped} (duplicates/invalid) of ${j.rows} lines.`);
          }}
          className="rounded-lg bg-sky-600 text-white px-4 py-2 text-sm disabled:opacity-50"
        >
          {loading ? "Importing…" : "Import"}
        </button>
        {result && <p className="text-slate-300 text-sm">{result}</p>}
      </div>
    </div>
  );
}
