import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/api-user";

const createSchema = z.object({
  categoryId: z.string(),
  yearMonth: z.number().int().min(200001).max(299912),
  limitCents: z.number().int().positive(),
});

export async function GET(req: Request) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const ym = searchParams.get("yearMonth");
  const where: import("@prisma/client").Prisma.BudgetWhereInput = { userId };
  if (ym) {
    const n = parseInt(ym, 10);
    if (!Number.isNaN(n)) where.yearMonth = n;
  }
  const list = await prisma.budget.findMany({ where, include: { category: true }, orderBy: { category: { name: "asc" } } });
  return NextResponse.json(list);
}

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const p = createSchema.safeParse(body);
  if (!p.success) return NextResponse.json({ error: p.error.flatten() }, { status: 400 });
  const c = await prisma.category.findFirst({ where: { id: p.data.categoryId, userId } });
  if (!c) return NextResponse.json({ error: "Invalid category" }, { status: 400 });
  try {
    const b = await prisma.budget.create({ data: { userId, ...p.data }, include: { category: true } });
    return NextResponse.json(b, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Budget for this category and month already exists" }, { status: 409 });
  }
}
