import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/api-user";
import { makeImportHash } from "@/lib/import-hash";
import { startOfDay, endOfDay, parseISO, isValid } from "date-fns";

const createSchema = z.object({
  bankAccountId: z.string(),
  categoryId: z.string().nullable().optional(),
  date: z.string().refine((s) => isValid(parseISO(s)) || !Number.isNaN(Date.parse(s)), "Invalid date"),
  amountCents: z.number().int(),
  description: z.string().min(1).max(500),
  tagIds: z.array(z.string()).optional(),
  importHash: z.string().optional().nullable(),
});

const txInclude = {
  category: true,
  bankAccount: true,
  tags: { include: { tag: true } },
} as const;

function parseDate(d: string): Date {
  const t = d.includes("T") ? d : `${d}T12:00:00.000Z`;
  return new Date(t);
}

export async function GET(req: Request) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const fromQ = searchParams.get("from");
  const toQ = searchParams.get("to");
  const accountId = searchParams.get("accountId");
  const categoryId = searchParams.get("categoryId");
  const q = searchParams.get("q")?.trim();

  const where: import("@prisma/client").Prisma.TransactionWhereInput = { userId };
  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (fromQ && isValid(parseISO(fromQ))) dateFilter.gte = startOfDay(parseISO(fromQ));
  if (toQ && isValid(parseISO(toQ))) dateFilter.lte = endOfDay(parseISO(toQ));
  if (Object.keys(dateFilter).length) where.date = dateFilter;
  if (accountId) where.bankAccountId = accountId;
  if (categoryId) where.categoryId = categoryId;
  if (q) {
    where.description = { contains: q, mode: "insensitive" };
  }

  const list = await prisma.transaction.findMany({
    where,
    include: txInclude,
    orderBy: [{ date: "desc" }, { id: "desc" }],
    take: 2000,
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
  if (p.data.categoryId) {
    const cat = await prisma.category.findFirst({ where: { id: p.data.categoryId, userId } });
    if (!cat) return NextResponse.json({ error: "Invalid category" }, { status: 400 });
  }
  if (p.data.tagIds?.length) {
    const c = await prisma.tag.count({ where: { id: { in: p.data.tagIds }, userId } });
    if (c !== p.data.tagIds.length) return NextResponse.json({ error: "Invalid tags" }, { status: 400 });
  }

  const d = parseDate(p.data.date as string);
  const dateKey = d.toISOString().slice(0, 10);
  const fromImport = Boolean((body as { fromImport?: boolean }).fromImport);
  const finalHash = fromImport
    ? (p.data.importHash ??
        makeImportHash({
          userId,
          bankAccountId: p.data.bankAccountId,
          dateKey,
          amountCents: p.data.amountCents,
          description: p.data.description,
        }))
    : null;

  if (finalHash) {
    const exist = await prisma.transaction.findFirst({ where: { userId, importHash: finalHash } });
    if (exist) {
      return NextResponse.json({ duplicate: true, id: exist.id, transaction: exist }, { status: 200 });
    }
  }

  const created = await prisma.transaction.create({
    data: {
      userId,
      bankAccountId: p.data.bankAccountId,
      categoryId: p.data.categoryId ?? null,
      date: d,
      amountCents: p.data.amountCents,
      description: p.data.description,
      importHash: finalHash,
      tags:
        p.data.tagIds && p.data.tagIds.length
          ? { create: p.data.tagIds.map((id) => ({ tag: { connect: { id } } })) }
          : undefined,
    },
    include: txInclude,
  });
  return NextResponse.json(created, { status: 201 });
}
