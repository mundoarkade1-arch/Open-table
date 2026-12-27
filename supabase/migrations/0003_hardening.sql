-- Endurecimento apontado pelo verificador de segurança do Supabase (já aplicado no projeto open-table).
revoke all on function public.handle_new_user() from public, anon, authenticated;   -- função de gatilho: ninguém a chama pela API
alter function public.err(text) set search_path = public;
revoke execute on function public.is_member(uuid) from public, anon;                -- usada pelas políticas de leitura (authenticated)
grant execute on function public.is_member(uuid) to authenticated, service_role;
