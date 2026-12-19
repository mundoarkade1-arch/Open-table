import { supabase } from "./supabase";

export class ApiError extends Error { constructor(public code: string, message: string) { super(message); } }

export async function api<T>(path: string, init: { method?: string; body?: unknown; idempotencyKey?: string } = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  let r: Response;
  try {
    r = await fetch(`${import.meta.env.VITE_API_URL}${path}`, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(init.idempotencyKey ? { "idempotency-key": init.idempotencyKey } : {}) },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  } catch { throw new ApiError("network", "Sem conexão com o servidor. Tente de novo."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(j?.error?.code ?? "internal", j?.error?.message ?? "Algo deu errado.");
  return j as T;
}
