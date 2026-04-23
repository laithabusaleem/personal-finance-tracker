import { PrismaClient, BankAccountType, RecurringFrequency } from "@prisma/client";
import { hash } from "bcryptjs";
import { addMonths, setDate, startOfDay } from "date-fns";

const prisma = new PrismaClient();

const cats = [
  { name: "Food & Dining", color: "#f97316" },
  { name: "Transport", color: "#3b82f6" },
  { name: "Bills", color: "#a855f7" },
  { name: "Shopping", color: "#ec4899" },
  { name: "Income", color: "#22c55e" },
  { name: "Health", color: "#14b8a6" },
  { name: "Entertainment", color: "#eab308" },
];

const tags = ["Essential", "Recurring", "Work", "Tax-Deductible"];

function rnd(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

async function main() {
  const email = "demo@example.com";
  const password = await hash("demo1234", 10);

  await prisma.user.deleteMany({ where: { email } });
  const user = await prisma.user.create({
    data: { email, name: "Demo User", passwordHash: password },
  });

  const checking = await prisma.bankAccount.create({
    data: { userId: user.id, name: "Main Checking", type: BankAccountType.CHECKING, openingBalanceCents: 2_500_00 },
  });
  const savings = await prisma.bankAccount.create({
    data: { userId: user.id, name: "High-Yield Savings", type: BankAccountType.SAVINGS, openingBalanceCents: 10_000_00 },
  });
  const cc = await prisma.bankAccount.create({
    data: { userId: user.id, name: "Rewards Visa", type: BankAccountType.CREDIT_CARD, openingBalanceCents: 0 },
  });

  const categories = await Promise.all(
    cats.map((c) => prisma.category.create({ data: { userId: user.id, name: c.name, color: c.color } })),
  );
  const tagEnts = await Promise.all(
    tags.map((t) => prisma.tag.create({ data: { userId: user.id, name: t } })),
  );

  const cMap = (name: string) => categories.find((x) => x.name === name)!;

  // 6 full months: Nov 2025 through Apr 2026 (6 months) — seed date Apr 23 2026
  const start = new Date(Date.UTC(2025, 10, 1)); // Nov
  for (let m = 0; m < 6; m++) {
    const month = addMonths(start, m);
    const y = month.getUTCFullYear();
    const mo = month.getUTCMonth();
    const days = new Date(y, mo + 1, 0).getDate();

    // Monthly salary to checking
    await prisma.transaction.create({
      data: {
        userId: user.id,
        bankAccountId: checking.id,
        categoryId: cMap("Income").id,
        date: new Date(Date.UTC(y, mo, 1)),
        amountCents: 5_200_00,
        description: "Salary (net)",
        tags: { create: [{ tag: { connect: { id: tagEnts.find((t) => t.name === "Recurring")!.id } } }] },
      },
    });

    for (let d = 1; d <= days; d += 1 + Math.floor(rnd(m * 100 + d) * 2)) {
      const k = m * 1000 + d;
      const r = rnd(k);
      if (r < 0.35) {
        const amt = 800 + Math.floor(rnd(k + 1) * 2_200);
        await prisma.transaction.create({
          data: {
            userId: user.id,
            bankAccountId: checking.id,
            categoryId: cMap("Food & Dining").id,
            date: new Date(Date.UTC(y, mo, d)),
            amountCents: -amt,
            description: "Groceries and dining",
            tags: { create: [{ tag: { connect: { id: tagEnts[0]!.id } } }] },
          },
        });
      } else if (r < 0.55) {
        const amt = 1_200 + Math.floor(rnd(k + 2) * 3_000);
        await prisma.transaction.create({
          data: {
            userId: user.id,
            bankAccountId: checking.id,
            categoryId: cMap("Transport").id,
            date: new Date(Date.UTC(y, mo, d)),
            amountCents: -amt,
            description: "Commute and fuel",
          },
        });
      } else if (r < 0.72) {
        const amt = 1_500 + Math.floor(rnd(k + 3) * 4_000);
        await prisma.transaction.create({
          data: {
            userId: user.id,
            bankAccountId: cc.id,
            categoryId: cMap("Shopping").id,
            date: new Date(Date.UTC(y, mo, d)),
            amountCents: amt,
            description: "Online / retail",
          },
        });
      } else if (r < 0.88) {
        const amt = 3_000 + Math.floor(rnd(k + 4) * 2_000);
        await prisma.transaction.create({
          data: {
            userId: user.id,
            bankAccountId: checking.id,
            categoryId: cMap("Bills").id,
            date: new Date(Date.UTC(y, mo, d)),
            amountCents: -amt,
            description: "Utilities and subscriptions",
            tags: { create: [{ tag: { connect: { id: tagEnts[1]!.id } } }] },
          },
        });
      } else {
        const amt = 1_000 + Math.floor(rnd(k + 5) * 1_500);
        await prisma.transaction.create({
          data: {
            userId: user.id,
            bankAccountId: checking.id,
            categoryId: cMap("Entertainment").id,
            date: new Date(Date.UTC(y, mo, d)),
            amountCents: -amt,
            description: "Fun and events",
          },
        });
      }
    }

    // Small savings transfer
    if (m % 2 === 0) {
      await prisma.transaction.create({
        data: {
          userId: user.id,
          bankAccountId: savings.id,
          categoryId: cMap("Income").id,
          date: new Date(Date.UTC(y, mo, 15)),
          amountCents: 500_00,
          description: "Transfer in",
        },
      });
      await prisma.transaction.create({
        data: {
          userId: user.id,
          bankAccountId: checking.id,
          categoryId: cMap("Bills").id,
          date: new Date(Date.UTC(y, mo, 15)),
          amountCents: -500_00,
          description: "To savings",
        },
      });
    }
  }

  // Budgets for current and previous month
  const yms = [202512, 202601, 202602, 202603, 202604];
  for (const ym of yms) {
    await prisma.budget.create({
      data: { userId: user.id, categoryId: cMap("Food & Dining").id, yearMonth: ym, limitCents: 1_200_00 },
    });
    await prisma.budget.create({
      data: { userId: user.id, categoryId: cMap("Transport").id, yearMonth: ym, limitCents: 800_00 },
    });
  }

  const nextM = setDate(startOfDay(addMonths(new Date(), 0)), 1);
  const nextRun = new Date(nextM);
  nextRun.setDate(2);

  await prisma.recurringRule.create({
    data: {
      userId: user.id,
      bankAccountId: checking.id,
      categoryId: cMap("Bills").id,
      amountCents: -1_200_00,
      description: "Rent (sample recurring)",
      frequency: RecurringFrequency.MONTHLY,
      dayOfMonth: 1,
      startDate: new Date(2025, 0, 1),
      nextRunAt: nextRun,
      tagLinks: { create: [{ tag: { connect: { id: tagEnts[1]!.id } } }] },
    },
  });

  // eslint-disable-next-line no-console
  console.log("Seed OK — login:", email, "password: demo1234");
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    return prisma.$disconnect().then(() => process.exit(1));
  });
