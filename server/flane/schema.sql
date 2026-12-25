-- Flâne : voyages partagés, chiffrés sur les téléphones. Indépendant du reste de ce projet.
create schema flane;
revoke all on schema flane from public;
comment on schema flane is 'Synchronisation des voyages partagés de l''app Flâne (contenu chiffré). Sans lien avec les autres tables.';

create table flane.trips (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{22}$'),
  auth bytea not null,
  rev integer not null default 1,
  data text not null check (length(data) <= 120000),
  stopped boolean not null default false,
  updated_at timestamptz not null default now()
);
create table flane.hits (who bytea not null, day date not null, kind text not null, n integer not null default 1, primary key (who, day, kind));
alter table flane.trips enable row level security;
alter table flane.hits enable row level security;

create function public.flane_sync(p_op text, p_id text, p_auth text, p_rev integer, p_data text, p_who text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t flane.trips;
  h bytea := sha256(convert_to(coalesce(p_auth, ''), 'UTF8'));
  w bytea := sha256(convert_to(coalesce(p_who, ''), 'UTF8'));
  c integer;
begin
  if p_id is null or p_id !~ '^[A-Za-z0-9_-]{22}$' or p_auth is null or p_auth !~ '^[A-Za-z0-9_-]{43}$' then
    return jsonb_build_object('s', 'bad');
  end if;
  if p_op = 'get' then
    select * into t from flane.trips where id = p_id;
  elsif p_op in ('put', 'stop') then
    insert into flane.hits (who, day, kind) values (w, current_date, 'write')
      on conflict (who, day, kind) do update set n = flane.hits.n + 1 returning n into c;
    if c > 3000 then return jsonb_build_object('s', 'limit'); end if;
    select * into t from flane.trips where id = p_id for update;
  else
    return jsonb_build_object('s', 'bad');
  end if;

  if t.id is null then
    if p_op <> 'put' or p_rev is distinct from 0 then return jsonb_build_object('s', 'none'); end if;
    if p_data is null or length(p_data) > 120000 then return jsonb_build_object('s', 'bad'); end if;
    delete from flane.trips where updated_at < now() - interval '400 days';
    delete from flane.hits where day < current_date - 1;
    insert into flane.hits (who, day, kind) values (w, current_date, 'create')
      on conflict (who, day, kind) do update set n = flane.hits.n + 1 returning n into c;
    if c > 20 or (select count(*) from flane.trips) >= 500 then return jsonb_build_object('s', 'limit'); end if;
    insert into flane.trips (id, auth, data) values (p_id, h, p_data) on conflict do nothing;
    if not found then return jsonb_build_object('s', 'none'); end if;
    return jsonb_build_object('s', 'ok', 'rev', 1);
  end if;

  if t.auth <> h then return jsonb_build_object('s', 'none'); end if;
  if t.stopped then return jsonb_build_object('s', 'stopped'); end if;
  if p_op = 'get' then
    if t.rev = p_rev then return jsonb_build_object('s', 'same', 'rev', t.rev); end if;
    return jsonb_build_object('s', 'ok', 'rev', t.rev, 'data', t.data);
  end if;
  if p_op = 'stop' then
    update flane.trips set stopped = true, data = '', updated_at = now() where id = p_id;
    return jsonb_build_object('s', 'stopped');
  end if;
  if p_data is null or length(p_data) > 120000 then return jsonb_build_object('s', 'bad'); end if;
  if t.rev is distinct from p_rev then return jsonb_build_object('s', 'conflict', 'rev', t.rev, 'data', t.data); end if;
  update flane.trips set rev = rev + 1, data = p_data, updated_at = now() where id = p_id;
  return jsonb_build_object('s', 'ok', 'rev', t.rev + 1);
end $$;
revoke all on function public.flane_sync(text, text, text, integer, text, text) from public, anon, authenticated;
grant execute on function public.flane_sync(text, text, text, integer, text, text) to service_role;
