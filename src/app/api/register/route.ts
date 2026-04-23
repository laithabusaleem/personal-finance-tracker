import { NextResponse } from "next/server";
import { z } from "zod";
import { hash } from "bcryptjs";
import { BankAccountType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "At least 8 characters"),
  name: z.string().max(100).optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { email, password, name } = parsed.data;
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    return NextResponse.json({ error: "Email already registered" }, { status: 409 });
  }
  const passwordHash = await hash(password, 10);
  const user = await prisma.$transaction(async (tx) => {
    const u = await tx.user.create({
      data: { email, name: name ?? null, passwordHash },
    });
    await tx.category.createMany({
      data: [
        { userId: u.id, name: "Uncategorized", color: "#94a3b8" },
        { userId: u.id, name: "Food & Dining", color: "#f97316" },
        { userId: u.id, name: "Transport", color: "#3b82f6" },
        { userId: u.id, name: "Bills", color: "#a855f7" },
        { userId: u.id, name: "Income", color: "#22c55e" },
      ],
      skipDuplicates: true,
    });
    await tx.bankAccount.create({
      data: { userId: u.id, name: "Checking", type: BankAccountType.CHECKING, openingBalanceCents: 0 },
    });
    return u;
  });
  return NextResponse.json({ id: user.id, email: user.email });
}
