"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const PIE_COLORS = ["#6366f1", "#22c55e", "#f97316", "#3b82f6", "#a855f7", "#ec4899", "#14b8a6", "#eab308"];

type PieRow = { name: string; color: string; value: number };
type TrendRow = { yearMonth: number; monthLabel: string; spend: number };
type BarRow = { id: string; category: string; color: string; limit: number; spent: number; pct: number };

export function CategoryPie({ data }: { data: PieRow[] }) {
  if (!data.length) {
    return <p className="text-slate-500 text-sm">No category spending for this month.</p>;
  }
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <PieChart>
          <Pie dataKey="value" nameKey="name" data={data} cx="50%" cy="50%" outerRadius={90} label>
            {data.map((_, i) => (
              <Cell key={i} fill={data[i]!.color || PIE_COLORS[i % PIE_COLORS.length]!} />
            ))}
          </Pie>
          <Tooltip formatter={(v) => (typeof v === "number" ? `$${v.toFixed(2)}` : v)} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SpendTrend({ data }: { data: TrendRow[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
          <XAxis dataKey="monthLabel" tick={{ fill: "#94a3b8", fontSize: 12 }} />
          <YAxis tick={{ fill: "#94a3b8", fontSize: 12 }} tickFormatter={(v) => `$${v}`} />
          <Tooltip
            contentStyle={{ background: "#0f172a", border: "1px solid #334155" }}
            formatter={(v) => (typeof v === "number" ? [`$${v.toFixed(2)}`, "Spend"] : v)}
          />
          <Line type="monotone" dataKey="spend" stroke="#38bdf8" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BudgetBars({ data }: { data: BarRow[] }) {
  if (!data.length) {
    return <p className="text-slate-500 text-sm">No budgets for this month.</p>;
  }
  const norm = data.map((b) => ({
    ...b,
    over: b.pct > 100 ? b.pct - 100 : 0,
    safe: Math.min(100, b.pct),
  }));
  const maxX = Math.max(110, ...norm.map((n) => n.pct));
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <BarChart data={norm} layout="vertical" margin={{ left: 24, right: 16, top: 8, bottom: 0 }}>
          <CartesianGrid stroke="#334155" strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" domain={[0, maxX]} tick={{ fill: "#94a3b8" }} tickFormatter={(v) => `${v}%`} />
          <YAxis
            dataKey="category"
            type="category"
            width={100}
            tick={{ fill: "#94a3b8", fontSize: 11 }}
            interval={0}
          />
          <Tooltip
            contentStyle={{ background: "#0f172a", border: "1px solid #334155" }}
            formatter={(_v, _n, item) => {
              const p = item?.payload as BarRow;
              if (!p) return null;
              return [`$${p.spent.toFixed(2)} of $${p.limit.toFixed(2)}`, "Spent / limit"];
            }}
          />
          <Bar dataKey="safe" name="Within" stackId="a" fill="#22c55e" />
          <Bar dataKey="over" name="Over" stackId="a" fill="#f43f5e" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
