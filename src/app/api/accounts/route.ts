import { NextResponse } from "next/server";
import { z } from "zod";
import { BankAccountType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAccountBalanceCents } from "@/lib/balance";
import { requireUserId } from "@/lib/api-user";

const createSchema = z.object({
  name: z.string().min(1).max(120),
  type: z.nativeEnum(BankAccountType),
  openingBalanceCents: z.number().int().optional().default(0),
  currency: z.string().max(8).optional().default("USD"),
});

export async function GET() {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const accounts = await prisma.bankAccount.findMany({ where: { userId }, orderBy: { name: "asc" } });
  const withBal = await Promise.all(
    accounts.map(async (a) => {
      const balanceCents = await getAccountBalanceCents(a.id);
      return { ...a, balanceCents };
    }),
  );
  return NextResponse.json(withBal);
}

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const p = createSchema.safeParse(body);
  if (!p.success) return NextResponse.json({ error: p.error.flatten() }, { status: 400 });

  const acc = await prisma.bankAccount.create({ data: { userId, ...p.data } });
  const balanceCents = await getAccountBalanceCents(acc.id);
  return NextResponse.json({ ...acc, balanceCents });
}
