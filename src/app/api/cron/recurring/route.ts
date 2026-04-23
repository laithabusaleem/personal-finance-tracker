import { NextResponse } from "next/server";
import { startOfDay } from "date-fns";
import { prisma } from "@/lib/prisma";
import { computeNextRun } from "@/lib/recurring-schedule";

function verifyCronAuth(req: Request) {
  const auth = process.env.CRON_SECRET;
  if (!auth) return process.env.NODE_ENV !== "production";
  const h = req.headers.get("authorization");
  if (h === `Bearer ${auth}`) return true;
  const q = new URL(req.url).searchParams.get("secret");
  if (q === auth) return true;
  return false;
}

async function runRecurring(req: Request) {
  if (!verifyCronAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const now = new Date();
  const due = await prisma.recurringRule.findMany({ where: { nextRunAt: { lte: now } } });
  const created: string[] = [];
  for (const r of due) {
    if (r.endDate && r.endDate < startOfDay(now)) {
      continue;
    }
    const thisRun = r.nextRunAt;
    const links = await prisma.recurringRuleOnTag.findMany({ where: { recurringRuleId: r.id } });
    await prisma.$transaction(async (tx) => {
      await tx.transaction.create({
        data: {
          userId: r.userId,
          bankAccountId: r.bankAccountId,
          categoryId: r.categoryId,
          date: thisRun,
          amountCents: r.amountCents,
          description: r.description,
          recurringRuleId: r.id,
          tags:
            links.length > 0
              ? { create: links.map((l) => ({ tag: { connect: { id: l.tagId } } })) }
              : undefined,
        },
      });
      const next = computeNextRun(thisRun, r.frequency, { dayOfMonth: r.dayOfMonth, weekDay: r.weekDay });
      await tx.recurringRule.update({
        where: { id: r.id },
        data: { lastRunAt: thisRun, nextRunAt: startOfDay(next) },
      });
    });
    created.push(r.id);
  }
  return NextResponse.json({ ok: true, processed: created.length, ids: created });
}

export async function GET(req: Request) {
  return runRecurring(req);
}

export async function POST(req: Request) {
  return runRecurring(req);
}
