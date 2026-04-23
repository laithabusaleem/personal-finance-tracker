import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/api-user";

const createSchema = z.object({ name: z.string().min(1).max(80), color: z.string().max(20).optional() });

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const list = await prisma.category.findMany({ where: { userId }, orderBy: { name: "asc" } });
  return NextResponse.json(list);
}

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const p = createSchema.safeParse(body);
  if (!p.success) return NextResponse.json({ error: p.error.flatten() }, { status: 400 });
  try {
    const c = await prisma.category.create({ data: { userId, ...p.data, color: p.data.color ?? "#6366f1" } });
    return NextResponse.json(c);
  } catch (e) {
    return NextResponse.json({ error: "Category name must be unique" }, { status: 409 });
  }
}
