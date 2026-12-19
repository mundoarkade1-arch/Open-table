import { createClient } from "@supabase/supabase-js";
// Só a chave pública (anon). A chave de serviço existe apenas no Worker.
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL ?? "http://localhost", import.meta.env.VITE_SUPABASE_ANON_KEY ?? "anon");
export const configured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY && import.meta.env.VITE_API_URL);
