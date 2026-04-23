import { createHash } from "crypto";

export function makeImportHash(input: {
  userId: string;
  bankAccountId: string;
  dateKey: string;
  amountCents: number;
  description: string;
}): string {
  const norm = input.description.trim().toLowerCase().replace(/\s+/g, " ");
  const base = [input.userId, input.bankAccountId, input.dateKey, String(input.amountCents), norm].join(
    "|",
  );
  return createHash("sha256").update(base, "utf8").digest("hex");
}
