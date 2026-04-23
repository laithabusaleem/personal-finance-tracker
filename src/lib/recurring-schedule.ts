import { addDays, addMonths, addWeeks, addYears, setDate, startOfDay } from "date-fns";
import type { RecurringFrequency } from "@prisma/client";

export function computeNextRun(
  from: Date,
  frequency: RecurringFrequency,
  opts: { dayOfMonth: number | null; weekDay: number | null },
): Date {
  const base = startOfDay(from);
  switch (frequency) {
    case "DAILY":
      return addDays(base, 1);
    case "WEEKLY":
      return addWeeks(base, 1);
    case "MONTHLY": {
      const dom = Math.min(28, Math.max(1, opts.dayOfMonth ?? base.getDate()));
      const n = addMonths(base, 1);
      return setDate(n, dom);
    }
    case "YEARLY":
      return addYears(base, 1);
    default:
      return addMonths(base, 1);
  }
}
