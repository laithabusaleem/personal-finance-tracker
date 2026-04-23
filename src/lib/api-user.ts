import { getServerSession } from "next-auth";
import { authOptions } from "./auth";

export async function requireUserId(): Promise<string | null> {
  const s = await getServerSession(authOptions);
  return s?.user?.id ?? null;
}

export async function requireUserIdOrThrow() {
  const id = await requireUserId();
  if (!id) {
    const err = new Error("UNAUTHORIZED");
    (err as { status?: number }).status = 401;
    throw err;
  }
  return id;
}
