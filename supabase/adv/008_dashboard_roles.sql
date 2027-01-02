alter table adv.operators add column role text not null default 'admin'
 check(role in ('admin','superadmin'));

create function adv.operator_role() returns text language sql stable security definer set search_path='' as $$
 select o.role from adv.operators o join public.profiles p on p.id=o.user_id
 where o.user_id=auth.uid() and p.is_admin and o.revoked_at is null
$$;
create or replace function adv.check_operator() returns void language plpgsql stable set search_path='' as $$
begin
 if adv.operator_role() is null then raise exception 'FORBIDDEN'; end if;
end $$;
create function adv.require_super() returns void language plpgsql stable set search_path='' as $$
begin
 if adv.operator_role() is distinct from 'superadmin' then raise exception 'FORBIDDEN'; end if;
end $$;
create function public.adv_access() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('role',adv.operator_role(),'operator',jsonb_build_object('id',u.id,'email',u.email))
 from auth.users u where u.id=auth.uid()
$$;
revoke all on function adv.operator_role(),adv.require_super(),adv.set_policy(text,int,timestamptz,text) from public,anon,authenticated;
alter function public.adv_operator_dashboard(date,date) set schema adv;
revoke all on function adv.adv_operator_dashboard(date,date) from public,anon,authenticated;
create function public.adv_operator_dashboard(date_from date,date_to date) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform adv.require_super();
 return adv.adv_operator_dashboard($1,$2);
end $$;
alter function public.adv_policy(text,int,timestamptz,text) set schema adv;
revoke all on function adv.adv_policy(text,int,timestamptz,text) from public,anon,authenticated;
create function public.adv_policy(zone text,rate int,valid_from timestamptz,note text) returns uuid language plpgsql security definer set search_path='' as $$
begin
 perform adv.require_super();
 return adv.adv_policy($1,$2,$3,$4);
end $$;
alter function public.adv_report(text,date,date,uuid) set schema adv;
revoke all on function adv.adv_report(text,date,date,uuid) from public,anon,authenticated;
create function public.adv_report(h text,date_from date,date_to date,cid uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if h is null then perform adv.require_super(); end if;
 return adv.adv_report($1,$2,$3,$4);
end $$;
revoke all on function public.adv_access() from public,anon;
grant execute on function public.adv_access() to authenticated;
revoke all on function public.adv_operator_dashboard(date,date) from public,anon;
grant execute on function public.adv_operator_dashboard(date,date) to authenticated;
revoke all on function public.adv_policy(text,int,timestamptz,text) from public,anon;
grant execute on function public.adv_policy(text,int,timestamptz,text) to authenticated;
revoke all on function public.adv_report(text,date,date,uuid) from public,anon;
grant execute on function public.adv_report(text,date,date,uuid) to authenticated;
notify pgrst,'reload schema';
