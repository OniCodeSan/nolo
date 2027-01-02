-- Private schema. Apply once, inside a transaction. No provider or HTTP calls.
create schema adv;
revoke all on schema adv from public, anon, authenticated;
create table adv.operators (
 user_id uuid primary key references auth.users, granted_at timestamptz not null default now(), revoked_at timestamptz
);
create table adv.areas (
 id text primary key check (length(trim(id))>0), enabled boolean not null default true
);
create table adv.policies (
 id uuid primary key default gen_random_uuid(), area_id text references adv.areas,
 bps int not null check(bps between 0 and 10000), effective_at timestamptz not null,
 actor uuid not null references auth.users, reason text not null check(length(trim(reason))>0),
 created_at timestamptz not null default now(), unique nulls not distinct(area_id,effective_at)
);
create table adv.campaigns (
 id uuid primary key default gen_random_uuid(), host_id text not null references public.hosts(id),
 area_id text not null references adv.areas, format text not null check(format in ('vehicle','fleet','display','brand')),
 starts date not null, days int not null check(days between 1 and 366),
 daily_cents bigint not null check(daily_cents between 1 and 1000000000),
 revision int not null default 1 check(revision>0),
 status text not null default 'draft' check(status in ('draft','review','approved','scheduled','active','paused','suspended','ended'))
);
create table adv.campaign_cars (
 campaign_id uuid references adv.campaigns, car_id text references public.cars(id), primary key(campaign_id,car_id)
);
create table adv.orders (
 id uuid primary key default gen_random_uuid(), campaign_id uuid not null references adv.campaigns,
 revision int not null, host_id text not null references public.hosts(id), area_id text not null references adv.areas,
 policy_id uuid not null references adv.policies, bps int not null check(bps between 0 and 10000),
 payment_key text not null unique check(length(trim(payment_key))>0),
 paid_at timestamptz not null default now(), total bigint not null check(total>0),
 google bigint not null check(google between 0 and total),
 unique(campaign_id,revision)
);
create table adv.allocations (
 order_id uuid references adv.orders, service_day date not null,
 google bigint not null check(google>=0), internal bigint not null check(internal>=0),
 primary key(order_id,service_day)
);
create table adv.ledger (
 event_key text primary key, order_id uuid not null references adv.orders,
 source text not null, destination text not null check(destination<>source),
 cents bigint not null check(cents>0), created_at timestamptz not null default now()
);
create table adv.area_days (
 area_id text references adv.areas, service_day date, reserved bigint not null default 0 check(reserved>=0),
 committed bigint not null default 0 check(committed>=0), spent bigint check(spent>=0),
 paused boolean not null default false, primary key(area_id,service_day)
);
create table adv.commitments (
 request_id uuid primary key, area_id text not null, service_day date not null,
 cents bigint not null check(cents>0), foreign key(area_id,service_day) references adv.area_days
);

do $$
declare t text;
begin
 for t in select tablename from pg_tables where schemaname='adv' loop
  execute format('alter table adv.%I enable row level security',t);
 end loop;
end $$;
revoke all on all tables in schema adv from public, anon, authenticated;

create function adv.immutable() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'IMMUTABLE'; end $$;
create trigger immutable before update or delete on adv.ledger for each row execute function adv.immutable();
create trigger immutable before update or delete on adv.orders for each row execute function adv.immutable();
create trigger immutable before update or delete on adv.policies for each row execute function adv.immutable();
create trigger immutable before update or delete on adv.allocations for each row execute function adv.immutable();

create function adv.check_car() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from adv.campaigns c join public.cars v on v.host_id=c.host_id
   where c.id=new.campaign_id and v.id=new.car_id and v.status='active' and c.status='draft')
 then raise exception 'INVALID_CAR'; end if;
 return new;
end $$;
create trigger check_car before insert or update on adv.campaign_cars for each row execute function adv.check_car();

create function adv.set_policy(zone text, rate int, valid_from timestamptz, note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not exists(select 1 from adv.operators where user_id=auth.uid() and revoked_at is null)
 then raise exception 'FORBIDDEN'; end if;
 insert into adv.policies(area_id,bps,effective_at,actor,reason)
 values(zone,rate,valid_from,auth.uid(),note) returning id into result;
 return result;
end $$;

-- Minimal host projection. Never return the split or other hosts' rows.
create function adv.my_campaigns() returns table(
 campaign_id uuid,host_id text,status text,starts date,days int,daily_cents bigint,paid_cents bigint
) language sql stable security definer set search_path='' as $$
 select c.id,c.host_id,c.status,c.starts,c.days,c.daily_cents,o.total
 from adv.campaigns c join public.hosts h on h.id=c.host_id
 left join adv.orders o on o.campaign_id=c.id and o.revision=c.revision
 where h.owner_user_id=auth.uid()
$$;

-- Server-only entry after payment verification. Only synthetic payments in ADV-03.
create function adv.record_paid(cid uuid, rev int, payment text, amount bigint)
returns uuid language plpgsql set search_path='' as $$
declare c adv.campaigns; p adv.policies; old_order adv.orders; oid uuid; g bigint;
begin
 if cid is null or rev is null or payment is null or amount is null then raise exception 'INVALID_INPUT'; end if;
 perform pg_advisory_xact_lock(hashtextextended(payment,0));
 select * into old_order from adv.orders where payment_key=payment;
 if found then
  if (old_order.campaign_id,old_order.revision,old_order.total) is distinct from (cid,rev,amount)
  then raise exception 'CONFLICT'; end if;
  return old_order.id;
 end if;
 select * into strict c from adv.campaigns where id=cid for update;
 if c.status<>'approved' or c.revision<>rev or amount<>c.days*c.daily_cents
 or c.starts<(now() at time zone 'Europe/Rome')::date then raise exception 'CONFLICT'; end if;
 if not exists(select 1 from adv.areas where id=c.area_id and enabled) then raise exception 'AREA_DISABLED'; end if;
 if c.format in ('vehicle','fleet') and
  (select count(*) from adv.campaign_cars where campaign_id=cid) < (case when c.format='fleet' then 2 else 1 end)
 then raise exception 'INVALID_CAR'; end if;
 if c.format='vehicle' and (select count(*) from adv.campaign_cars where campaign_id=cid)<>1
 then raise exception 'INVALID_CAR'; end if;
 if exists(select 1 from adv.campaign_cars m join public.cars v on v.id=m.car_id
  where m.campaign_id=cid and (v.host_id is distinct from c.host_id or v.status is distinct from 'active'))
 then raise exception 'INVALID_CAR'; end if;
 select * into p from adv.policies where (area_id=c.area_id or area_id is null) and effective_at<=now()
 order by area_id nulls last,effective_at desc limit 1;
 if not found then raise exception 'NO_POLICY'; end if;
 g:=round(amount::numeric*p.bps/10000);
 insert into adv.orders(campaign_id,revision,host_id,area_id,policy_id,bps,payment_key,total,google)
 values(cid,rev,c.host_id,c.area_id,p.id,p.bps,payment,amount,g) returning id into oid;
 insert into adv.allocations(order_id,service_day,google,internal)
 select oid,c.starts+i,share,c.daily_cents-share from (
  select i,g/c.days+(i<g%c.days)::int as share from generate_series(0,c.days-1) i
 ) d;
 insert into adv.ledger(event_key,order_id,source,destination,cents)
 select oid::text||':'||dest,oid,'paid',dest,value from
 (values ('google_reserved',g),('internal',amount-g)) v(dest,value) where value>0;
 update adv.campaigns set status='scheduled' where id=cid;
 return oid;
end $$;

-- Only an operator job can refresh the pool. Recalculate rather than increment.
create function adv.refresh_pool(zone text, d date) returns void language plpgsql set search_path='' as $$
begin
 insert into adv.area_days(area_id,service_day) values(zone,d) on conflict do nothing;
 perform 1 from adv.area_days where area_id=zone and service_day=d for update;
 update adv.area_days set reserved=(
  select coalesce(sum(a.google),0) from adv.allocations a join adv.orders o on a.order_id=o.id
  join adv.campaigns c on c.id=o.campaign_id and c.revision=o.revision
  where o.area_id=zone and a.service_day=d and c.status='active'
 ) where area_id=zone and service_day=d;
end $$;

create function adv.reserve(zone text,d date,request uuid,amount bigint)
returns void language plpgsql set search_path='' as $$
declare prior adv.commitments;
begin
 if amount is null or amount<=0 or request is null then raise exception 'INVALID_INPUT'; end if;
 perform pg_advisory_xact_lock(hashtextextended(request::text,1));
 select * into prior from adv.commitments where request_id=request;
 if found then
  if (prior.area_id,prior.service_day,prior.cents) is distinct from (zone,d,amount)
  then raise exception 'CONFLICT'; end if;
  return;
 end if;
 perform adv.refresh_pool(zone,d);
 update adv.area_days set committed=committed+amount where area_id=zone and service_day=d
 and not paused and spent is not null and reserved-committed-spent>=amount
 and exists(select 1 from adv.areas where id=zone and enabled);
 if not found then raise exception 'UNAVAILABLE'; end if;
 insert into adv.commitments values(request,zone,d,amount);
end $$;

revoke all on all functions in schema adv from public, anon, authenticated;
grant usage on schema adv to authenticated;
grant execute on function adv.my_campaigns(), adv.set_policy(text,int,timestamptz,text) to authenticated;
