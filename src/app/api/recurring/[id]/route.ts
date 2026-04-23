import { NextResponse } from "next/server";
import { z } from "zod";
import { RecurringFrequency } from "@prisma/client";
import { startOfDay } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/api-user";

const patchSchema = z.object({
  bankAccountId: z.string().optional(),
  categoryId: z.string().optional(),
  amountCents: z.number().int().optional(),
  description: z.string().min(1).max(500).optional(),
  frequency: z.nativeEnum(RecurringFrequency).optional(),
  dayOfMonth: z.number().int().min(1).max(28).optional().nullable(),
  weekDay: z.number().int().min(0).max(6).optional().nullable(),
  startDate: z.string().optional(),
  endDate: z.string().optional().nullable(),
  nextRunAt: z.string().optional(),
  tagIds: z.array(z.string()).optional(),
});

const include = { bankAccount: true, category: true, tagLinks: { include: { tag: true } } } as const;
type Ctx = { params: { id: string } };

export async function GET(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const r = await prisma.recurringRule.findFirst({ where: { id: params.id, userId }, include });
  if (!r) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(r);
}

export async function PATCH(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const r = await prisma.recurringRule.findFirst({ where: { id: params.id, userId } });
  if (!r) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => null);
  const p = patchSchema.safeParse(body);
  if (!p.success) return NextResponse.json({ error: p.error.flatten() }, { status: 400 });
  if (p.data.bankAccountId) {
    const a = await prisma.bankAccount.findFirst({ where: { id: p.data.bankAccountId, userId } });
    if (!a) return NextResponse.json({ error: "Invalid account" }, { status: 400 });
  }
  if (p.data.categoryId) {
    const c = await prisma.category.findFirst({ where: { id: p.data.categoryId, userId } });
    if (!c) return NextResponse.json({ error: "Invalid category" }, { status: 400 });
  }
  if (p.data.tagIds) {
    const c = await prisma.tag.count({ where: { id: { in: p.data.tagIds }, userId } });
    if (c !== p.data.tagIds.length) return NextResponse.json({ error: "Invalid tags" }, { status: 400 });
  }

  const { tagIds, startDate, endDate, nextRunAt, ...rest } = p.data;
  const data: import("@prisma/client").Prisma.RecurringRuleUpdateInput = { ...rest };
  if (startDate) data.startDate = startOfDay(new Date(startDate));
  if (endDate !== undefined) data.endDate = endDate ? startOfDay(new Date(endDate)) : null;
  if (nextRunAt) data.nextRunAt = startOfDay(new Date(nextRunAt));
  if (tagIds !== undefined) {
    data.tagLinks = { deleteMany: {}, create: tagIds.map((id) => ({ tag: { connect: { id } } })) };
  }
  const u = await prisma.recurringRule.update({ where: { id: r.id }, data, include });
  return NextResponse.json(u);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const r = await prisma.recurringRule.findFirst({ where: { id: params.id, userId } });
  if (!r) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.recurringRule.delete({ where: { id: r.id } });
  return NextResponse.json({ ok: true });
}
