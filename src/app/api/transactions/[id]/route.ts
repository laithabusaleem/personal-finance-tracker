import { NextResponse } from "next/server";
import { z } from "zod";
import { isValid, parseISO } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/api-user";

const patchSchema = z.object({
  bankAccountId: z.string().optional(),
  categoryId: z.string().nullable().optional(),
  date: z.string().refine((s) => isValid(parseISO(s)) || !Number.isNaN(Date.parse(s))).optional(),
  amountCents: z.number().int().optional(),
  description: z.string().min(1).max(500).optional(),
  tagIds: z.array(z.string()).optional(),
});

const include = { category: true, bankAccount: true, tags: { include: { tag: true } } } as const;
type Ctx = { params: { id: string } };

function parseDate(d: string): Date {
  const t = d.includes("T") ? d : `${d}T12:00:00.000Z`;
  return new Date(t);
}

export async function GET(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const t = await prisma.transaction.findFirst({ where: { id: params.id, userId }, include });
  if (!t) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(t);
}

export async function PATCH(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const t = await prisma.transaction.findFirst({ where: { id: params.id, userId } });
  if (!t) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => null);
  const p = patchSchema.safeParse(body);
  if (!p.success) return NextResponse.json({ error: p.error.flatten() }, { status: 400 });
  if (p.data.bankAccountId) {
    const acc = await prisma.bankAccount.findFirst({ where: { id: p.data.bankAccountId, userId } });
    if (!acc) return NextResponse.json({ error: "Invalid account" }, { status: 400 });
  }
  if (p.data.categoryId) {
    const c = await prisma.category.findFirst({ where: { id: p.data.categoryId, userId } });
    if (!c) return NextResponse.json({ error: "Invalid category" }, { status: 400 });
  }
  if (p.data.tagIds) {
    const c = await prisma.tag.count({ where: { id: { in: p.data.tagIds }, userId } });
    if (c !== p.data.tagIds.length) return NextResponse.json({ error: "Invalid tags" }, { status: 400 });
  }

  const { tagIds, date, ...rest } = p.data;
  const data: import("@prisma/client").Prisma.TransactionUpdateInput = { ...rest };
  if (date) data.date = parseDate(date);
  if (tagIds !== undefined) {
    data.tags = { deleteMany: {}, create: tagIds.map((id) => ({ tag: { connect: { id } } })) };
  }
  const u = await prisma.transaction.update({ where: { id: t.id }, data, include });
  return NextResponse.json(u);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const t = await prisma.transaction.findFirst({ where: { id: params.id, userId } });
  if (!t) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.transaction.delete({ where: { id: t.id } });
  return NextResponse.json({ ok: true });
}
