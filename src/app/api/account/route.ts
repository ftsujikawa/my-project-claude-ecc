import { getCurrentSession } from "@/lib/session";

const NO_STORE = { headers: { "cache-control": "private, no-store" } };

export async function GET(): Promise<Response> {
  const session = await getCurrentSession();
  if (!session) {
    return Response.json(
      { success: false, error: "ログインが必要です" },
      { ...NO_STORE, status: 401 },
    );
  }
  const { name, email } = session.user;
  return Response.json({ success: true, data: { name, email } }, NO_STORE);
}
