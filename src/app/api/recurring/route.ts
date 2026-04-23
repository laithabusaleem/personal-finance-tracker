import { NextResponse } from "next/server";
import { z } from "zod";
import { RecurringFrequency } from "@prisma/client";
import { startOfDay } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/api-user";

const createSchema = z.object({
  bankAccountId: z.string(),
  categoryId: z.string(),
  amountCents: z.number().int(),
  description: z.string().min(1).max(500),
  frequency: z.nativeEnum(RecurringFrequency),
  dayOfMonth: z.number().int().min(1).max(28).optional().nullable(),
  weekDay: z.number().int().min(0).max(6).optional().nullable(),
  startDate: z.string(),
  endDate: z.string().optional().nullable(),
  nextRunAt: z.string().optional(),
  tagIds: z.array(z.string()).optional(),
});

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const list = await prisma.recurringRule.findMany({
    where: { userId },
    include: { bankAccount: true, category: true, tagLinks: { include: { tag: true } } },
    orderBy: { nextRunAt: "asc" },
  });
  return NextResponse.json(list);
}

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const p = createSchema.safeParse(body);
  if (!p.success) return NextResponse.json({ error: p.error.flatten() }, { status: 400 });
  const acc = await prisma.bankAccount.findFirst({ where: { id: p.data.bankAccountId, userId } });
  if (!acc) return NextResponse.json({ error: "Invalid account" }, { status: 400 });
  const cat = await prisma.category.findFirst({ where: { id: p.data.categoryId, userId } });
  if (!cat) return NextResponse.json({ error: "Invalid category" }, { status: 400 });
  if (p.data.tagIds?.length) {
    const c = await prisma.tag.count({ where: { id: { in: p.data.tagIds }, userId } });
    if (c !== p.data.tagIds.length) return NextResponse.json({ error: "Invalid tags" }, { status: 400 });
  }

  const start = startOfDay(new Date(p.data.startDate));
  const end = p.data.endDate ? startOfDay(new Date(p.data.endDate)) : null;
  const next =
    p.data.nextRunAt && !Number.isNaN(Date.parse(p.data.nextRunAt))
      ? new Date(p.data.nextRunAt)
      : start;

  const r = await prisma.recurringRule.create({
    data: {
      userId,
      bankAccountId: p.data.bankAccountId,
      categoryId: p.data.categoryId,
      amountCents: p.data.amountCents,
      description: p.data.description,
      frequency: p.data.frequency,
      dayOfMonth: p.data.dayOfMonth ?? null,
      weekDay: p.data.weekDay ?? null,
      startDate: start,
      endDate: end,
      nextRunAt: startOfDay(next),
      tagLinks:
        p.data.tagIds && p.data.tagIds.length
          ? { create: p.data.tagIds.map((id) => ({ tag: { connect: { id } } })) }
          : undefined,
    },
    include: { bankAccount: true, category: true, tagLinks: { include: { tag: true } } },
  });
  return NextResponse.json(r, { status: 201 });
}
