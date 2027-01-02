-- RPC richiesta da src/services/admin.js, assente negli script storici.
create function public.admin_list_users()
returns table(id uuid, email text, full_name text, is_admin boolean, role text,
              created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise insufficient_privilege using message = 'Solo amministratori';
  end if;
  return query select u.id, u.email::text, p.full_name, p.is_admin,
    u.raw_app_meta_data->>'role', u.created_at, u.last_sign_in_at
    from auth.users u join public.profiles p on p.id=u.id;
end;
$$;
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.admin_list_users() to authenticated;

-- Il catalogo pubblico passa da cars_public, che omette le note interne.
drop policy if exists "public read cars active" on public.cars;
