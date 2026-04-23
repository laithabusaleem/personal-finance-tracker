import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/api-user";

const createSchema = z.object({ name: z.string().min(1).max(60) });

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const list = await prisma.tag.findMany({ where: { userId }, orderBy: { name: "asc" } });
  return NextResponse.json(list);
}

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const p = createSchema.safeParse(body);
  if (!p.success) return NextResponse.json({ error: p.error.flatten() }, { status: 400 });
  try {
    const t = await prisma.tag.create({ data: { userId, name: p.data.name } });
    return NextResponse.json(t);
  } catch {
    return NextResponse.json({ error: "Tag name must be unique" }, { status: 409 });
  }
}
