import { NextResponse } from "next/server";
import { addMonths, endOfMonth, startOfMonth } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/api-user";
import { spendingAmountCents, yearMonthInt } from "@/lib/spending";

function ymToDate(ym: number) {
  const y = Math.floor(ym / 100);
  const m = (ym % 100) - 1;
  return { y, m };
}

export async function GET(req: Request) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const ymQ = searchParams.get("yearMonth");
  const now = new Date();
  const defYm = yearMonthInt(now);
  const yearMonth = ymQ ? parseInt(ymQ, 10) : defYm;
  if (Number.isNaN(yearMonth)) return NextResponse.json({ error: "Invalid yearMonth" }, { status: 400 });

  const { y, m } = ymToDate(yearMonth);
  const monthStart = startOfMonth(new Date(y, m, 1));
  const monthEnd = endOfMonth(new Date(y, m, 1));

  // Spending by category (selected month)
  const txMonth = await prisma.transaction.findMany({
    where: { userId, date: { gte: monthStart, lte: monthEnd } },
    include: { category: true, bankAccount: true },
  });
  const byCat: Record<string, { name: string; color: string; value: number }> = {};
  for (const t of txMonth) {
    const c = t.category;
    if (!c) continue;
    const s = spendingAmountCents(t.bankAccount.type, t.amountCents);
    if (s === 0) continue;
    const k = c.id;
    if (!byCat[k]) byCat[k] = { name: c.name, color: c.color, value: 0 };
    byCat[k].value += s;
  }
  const pie = Object.values(byCat).map((b) => ({ name: b.name, color: b.color, value: b.value / 100 }));

  // Six months up to and including the selected month (chronological)
  const trend: { yearMonth: number; monthLabel: string; spend: number }[] = [];
  for (let k = 0; k < 6; k += 1) {
    const d = addMonths(monthStart, -5 + k);
    const start = startOfMonth(d);
    const end = endOfMonth(d);
    const tlist = await prisma.transaction.findMany({
      where: { userId, date: { gte: start, lte: end } },
      include: { bankAccount: true },
    });
    const ym = yearMonthInt(start);
    const total = tlist.reduce((a, t) => a + spendingAmountCents(t.bankAccount.type, t.amountCents), 0);
    trend.push({
      yearMonth: ym,
      monthLabel: start.toLocaleString("default", { month: "short", year: "2-digit" }),
      spend: total / 100,
    });
  }

  // Budgets for this month
  const budgets = await prisma.budget.findMany({ where: { userId, yearMonth }, include: { category: true } });
  const budgetBars = await Promise.all(
    budgets.map(async (b) => {
      const spentList = await prisma.transaction.findMany({
        where: { userId, categoryId: b.categoryId, date: { gte: monthStart, lte: monthEnd } },
        include: { bankAccount: true },
      });
      const spent = spentList.reduce(
        (a, t) => a + spendingAmountCents(t.bankAccount.type, t.amountCents),
        0,
      );
      return {
        id: b.id,
        category: b.category.name,
        color: b.category.color,
        limit: b.limitCents / 100,
        spent: spent / 100,
        pct: b.limitCents > 0 ? Math.min(100, (spent / b.limitCents) * 100) : 0,
      };
    }),
  );

  return NextResponse.json({ yearMonth, pie, trend, budgetBars, monthStart, monthEnd });
}
