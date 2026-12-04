-- Perfis, uso diário de buscas e funções auxiliares.
-- Aplicar com: supabase db push

-- ─── profiles ───────────────────────────────────────────────────────────────
create table if not exists public.profiles (
    id           uuid primary key references auth.users (id) on delete cascade,
    display_name text,
    created_at   timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: dono lê" on public.profiles
    for select using (auth.uid() = id);
create policy "profiles: dono atualiza" on public.profiles
    for update using (auth.uid() = id) with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.profiles (id, display_name)
    values (
        new.id,
        coalesce(
            new.raw_user_meta_data ->> 'display_name',
            new.raw_user_meta_data ->> 'full_name',
            new.raw_user_meta_data ->> 'name'
        )
    )
    on conflict (id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- ─── search_usage ───────────────────────────────────────────────────────────
create table if not exists public.search_usage (
    user_id uuid not null references auth.users (id) on delete cascade,
    day     date not null,
    count   integer not null default 0 check (count >= 0),
    primary key (user_id, day)
);

alter table public.search_usage enable row level security;

-- O usuário só pode LER o próprio uso. Escrita apenas via service_role (Edge Function).
create policy "search_usage: dono lê" on public.search_usage
    for select using (auth.uid() = user_id);

-- Incremento atômico: só consome se ainda estiver abaixo do limite.
create or replace function public.consume_search(p_user uuid, p_day date, p_limit integer)
returns table (allowed boolean, used integer)
language plpgsql
security definer
set search_path = public
as $$
declare
    v_count integer;
begin
    insert into public.search_usage (user_id, day, count)
    values (p_user, p_day, 0)
    on conflict (user_id, day) do nothing;

    update public.search_usage
       set count = count + 1
     where user_id = p_user and day = p_day and count < p_limit
    returning count into v_count;

    if v_count is null then
        select s.count into v_count
          from public.search_usage s
         where s.user_id = p_user and s.day = p_day;
        return query select false, v_count;
    end if;

    return query select true, v_count;
end;
$$;

create or replace function public.refund_search(p_user uuid, p_day date)
returns void
language sql
security definer
set search_path = public
as $$
    update public.search_usage
       set count = greatest(count - 1, 0)
     where user_id = p_user and day = p_day;
$$;

revoke all on function public.consume_search(uuid, date, integer) from public, anon, authenticated;
revoke all on function public.refund_search(uuid, date) from public, anon, authenticated;
grant execute on function public.consume_search(uuid, date, integer) to service_role;
grant execute on function public.refund_search(uuid, date) to service_role;
