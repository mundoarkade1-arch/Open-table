import { createClient } from "@supabase/supabase-js";
// Valores PÚBLICOS por definição (URL do projeto e chave "publishable"/anon, que já vão no navegador). A chave de serviço NUNCA fica aqui.
// Podem ser trocados por variáveis VITE_* no build.
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? "https://yeaylereddcemfukjckr.supabase.co";
export const SUPABASE_ANON_KEY: string = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "sb_publishable_BoeV_zOkCydhM8kVxilL8A_twJ4EV7Y";
export const API_URL: string = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, ""); // vazio = mesmo endereço do site
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
export const configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
