import type { BankAccountType } from "@prisma/client";

/// Positive "spend" in cents for analytics (does not count payments/transfers the same)
export function spendingAmountCents(
  accountType: BankAccountType,
  amountCents: number,
): number {
  if (accountType === "CREDIT_CARD") return amountCents > 0 ? amountCents : 0;
  return amountCents < 0 ? -amountCents : 0;
}

export function yearMonthInt(d: Date): number {
  return d.getUTCFullYear() * 100 + (d.getUTCMonth() + 1);
}

export function parseYearMonth(ym: number): { y: number; m: number } {
  return { y: Math.floor(ym / 100), m: ym % 100 };
}
