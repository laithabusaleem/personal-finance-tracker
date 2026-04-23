import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAccountBalanceCents } from "@/lib/balance";
import { requireUserId } from "@/lib/api-user";

const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  openingBalanceCents: z.number().int().optional(),
  currency: z.string().max(8).optional(),
});

type Ctx = { params: { id: string } };

export async function GET(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const acc = await prisma.bankAccount.findFirst({ where: { id: params.id, userId } });
  if (!acc) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const balanceCents = await getAccountBalanceCents(acc.id);
  return NextResponse.json({ ...acc, balanceCents });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const acc = await prisma.bankAccount.findFirst({ where: { id: params.id, userId } });
  if (!acc) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => null);
  const p = patchSchema.safeParse(body);
  if (!p.success) return NextResponse.json({ error: p.error.flatten() }, { status: 400 });
  const u = await prisma.bankAccount.update({ where: { id: acc.id }, data: p.data });
  const balanceCents = await getAccountBalanceCents(u.id);
  return NextResponse.json({ ...u, balanceCents });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const acc = await prisma.bankAccount.findFirst({ where: { id: params.id, userId } });
  if (!acc) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.bankAccount.delete({ where: { id: acc.id } });
  return NextResponse.json({ ok: true });
}
