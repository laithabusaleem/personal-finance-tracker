import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/api-user";

const patchSchema = z.object({ name: z.string().min(1).max(80).optional(), color: z.string().max(20).optional() });
type Ctx = { params: { id: string } };

export async function PATCH(req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const c = await prisma.category.findFirst({ where: { id: params.id, userId } });
  if (!c) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => null);
  const p = patchSchema.safeParse(body);
  if (!p.success) return NextResponse.json({ error: p.error.flatten() }, { status: 400 });
  try {
    const u = await prisma.category.update({ where: { id: c.id }, data: p.data });
    return NextResponse.json(u);
  } catch {
    return NextResponse.json({ error: "Update failed" }, { status: 409 });
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const c = await prisma.category.findFirst({ where: { id: params.id, userId } });
  if (!c) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await prisma.category.delete({ where: { id: c.id } });
  return NextResponse.json({ ok: true });
}
