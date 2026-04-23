import { NextResponse } from "next/server";
import { z } from "zod";
import { parse } from "papaparse";
import { isValid, parseISO, startOfDay, endOfDay } from "date-fns";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/api-user";
import { makeImportHash } from "@/lib/import-hash";

const bodySchema = z.object({
  bankAccountId: z.string(),
  defaultCategoryName: z.string().optional(),
  /** Raw CSV */
  csv: z.string().min(1),
});

function parseAmount(raw: string): number | null {
  const t = raw.trim().replace(/[$,]/g, "");
  if (!t) return null;
  const n = Number(t);
  if (Number.isNaN(n)) return null;
  return Math.round(n * 100);
}

function parseDateCell(raw: string): Date | null {
  const s = raw.trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const p = parseISO(s.slice(0, 10));
    return isValid(p) ? startOfDay(p) : null;
  }
  const p = new Date(s);
  return Number.isNaN(p.getTime()) ? null : p;
}

export async function POST(req: Request) {
  const userId = await requireUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const json = await req.json().catch(() => null);
  const p = bodySchema.safeParse(json);
  if (!p.success) return NextResponse.json({ error: p.error.flatten() }, { status: 400 });

  const acc = await prisma.bankAccount.findFirst({ where: { id: p.data.bankAccountId, userId } });
  if (!acc) return NextResponse.json({ error: "Invalid account" }, { status: 400 });

  const parsed = parse<{ [k: string]: string }>(p.data.csv, { header: true, skipEmptyLines: true });
  if (parsed.errors.length) {
    return NextResponse.json({ error: "Could not parse CSV", details: parsed.errors[0] }, { status: 400 });
  }
  const rows = parsed.data;
  if (!rows.length) return NextResponse.json({ error: "No rows" }, { status: 400 });

  const first = rows[0] as Record<string, string>;
  const keys = Object.keys(first);

  const findCol = (names: string[]) => {
    const low = names.map((n) => n.toLowerCase());
    for (const k of keys) {
      if (low.includes(k.trim().toLowerCase())) return k;
    }
    for (const k of keys) {
      const t = k.toLowerCase();
      for (const n of low) {
        if (t.includes(n)) return k;
      }
    }
    return null;
  };

  const cDate = findCol(["date", "transaction date", "posted", "time"]);
  const cAmount = findCol(["amount", "debit", "credit"]);
  const cDesc = findCol(["description", "name", "memo", "details", "payee"]);
  if (!cDate || !cAmount) {
    return NextResponse.json(
      { error: "Need columns: date and amount (header names are matched loosely)" },
      { status: 400 },
    );
  }

  const categories = await prisma.category.findMany({ where: { userId } });
  const catByName = new Map(categories.map((c) => [c.name.toLowerCase(), c]));
  let defaultCat =
    (p.data.defaultCategoryName && catByName.get(p.data.defaultCategoryName.toLowerCase())) || catByName.get("uncategorized") || null;
  if (!defaultCat) {
    defaultCat = await prisma.category.create({
      data: { userId, name: "Uncategorized", color: "#94a3b8" },
    });
    catByName.set("uncategorized", defaultCat);
  }

  const cCategory = findCol(["category", "type"]);

  let created = 0;
  let skipped = 0;
  for (const row of rows) {
    const r = row as Record<string, string>;
    const d = parseDateCell(r[cDate] ?? "");
    if (!d) {
      skipped += 1;
      continue;
    }
    const amt = parseAmount(r[cAmount] ?? "");
    if (amt === null) {
      skipped += 1;
      continue;
    }
    const desc = (cDesc && r[cDesc] ? r[cDesc] : "Imported") || "Imported";
    let categoryId: string | null = defaultCat.id;
    if (cCategory && r[cCategory]) {
      const look = (r[cCategory] ?? "").trim().toLowerCase();
      if (look && catByName.has(look)) categoryId = catByName.get(look)!.id;
    }

    const dateKey = d.toISOString().slice(0, 10);
    const imHash = makeImportHash({
      userId,
      bankAccountId: acc.id,
      dateKey,
      amountCents: amt,
      description: desc,
    });
    const exist = await prisma.transaction.findFirst({ where: { userId, importHash: imHash } });
    if (exist) {
      skipped += 1;
      continue;
    }
    await prisma.transaction.create({
      data: {
        userId,
        bankAccountId: acc.id,
        categoryId,
        date: d,
        amountCents: amt,
        description: desc.slice(0, 500),
        importHash: imHash,
      },
    });
    created += 1;
  }
  return NextResponse.json({ created, skipped, rows: rows.length });
}
