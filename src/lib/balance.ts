import { prisma } from "./prisma";

export async function getAccountBalanceCents(bankAccountId: string) {
  const acc = await prisma.bankAccount.findUniqueOrThrow({ where: { id: bankAccountId } });
  const agg = await prisma.transaction.aggregate({
    where: { bankAccountId },
    _sum: { amountCents: true },
  });
  return acc.openingBalanceCents + (agg._sum.amountCents ?? 0);
}

export async function getAllBalancesMap(userId: string) {
  const accounts = await prisma.bankAccount.findMany({ where: { userId } });
  const ids = accounts.map((a) => a.id);
  if (ids.length === 0) return new Map<string, number>();

  const sums = await prisma.transaction.groupBy({
    by: ["bankAccountId"],
    where: { bankAccountId: { in: ids } },
    _sum: { amountCents: true },
  });
  const sumById = new Map(sums.map((s) => [s.bankAccountId, s._sum.amountCents ?? 0]));
  return new Map(
    accounts.map((a) => [a.id, a.openingBalanceCents + (sumById.get(a.id) ?? 0)]),
  );
}
