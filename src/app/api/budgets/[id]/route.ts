import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/api-user";

const patchSchema = z.object({ yearMonth: z.number().int().min(200001).max(299912).optional(), limitCents: z.number().int().positive().optional() });
type Ctx = { params: { id: string } };

export async function PATCH(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await prisma.budget.findFirst({ where: { id: params.id, userId } });
  if (!b) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => null);
  const p = patchSchema.safeParse(body);
  if (!p.success) return NextResponse.json({ error: p.error.flatten() }, { status: 400 });
  try {
    const u = await prisma.budget.update({ where: { id: b.id }, data: p.data, include: { category: true } });
    return NextResponse.json(u);
  } catch {
    return NextResponse.json({ error: "Update conflict" }, { status: 409 });
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = await prisma.budget.findFirst({ where: { id: params.id, userId } });
  if (!b) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.budget.delete({ where: { id: b.id } });
  return NextResponse.json({ ok: true });
}
