import { unparse } from "papaparse";
import { isValid, parseISO, startOfDay, endOfDay } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/api-user";

export async function GET(req: Request) {
  const userId = await requireUserId();
  if (!userId) return new Response("Unauthorized", { status: 401 });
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
  if (q) where.description = { contains: q, mode: "insensitive" };

  const list = await prisma.transaction.findMany({
    where,
    include: { category: true, bankAccount: true, tags: { include: { tag: true } } },
    orderBy: { date: "asc" },
    take: 10_000,
  });

  const flat = list.map((t) => ({
    date: t.date.toISOString().slice(0, 10),
    account: t.bankAccount.name,
    accountType: t.bankAccount.type,
    amountCents: t.amountCents,
    amount: (t.amountCents / 100).toFixed(2),
    description: t.description,
    category: t.category?.name ?? "",
    tags: t.tags.map((x) => x.tag.name).join("; "),
  }));
  const csv = unparse(flat);
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="transactions.csv"',
    },
  });
}
