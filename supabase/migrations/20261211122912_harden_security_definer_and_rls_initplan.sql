-- Hardening P1:
-- 1. Revoga EXECUTE de public/anon/authenticated nas funções SECURITY DEFINER de trigger/evento.
-- 2. Otimiza policies RLS (initplan) usando (select auth.uid()) e escopo explícito TO authenticated.

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

drop policy if exists "profiles: dono lê" on public.profiles;
create policy "profiles: dono lê" on public.profiles
    for select
    to authenticated
    using ((select auth.uid()) = id);

drop policy if exists "profiles: dono atualiza" on public.profiles;
create policy "profiles: dono atualiza" on public.profiles
    for update
    to authenticated
    using ((select auth.uid()) = id)
    with check ((select auth.uid()) = id);

drop policy if exists "search_usage: dono lê" on public.search_usage;
create policy "search_usage: dono lê" on public.search_usage
    for select
    to authenticated
    using ((select auth.uid()) = user_id);
