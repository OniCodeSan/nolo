-- Only measured opportunities use this path. No IP, precise position, referrer or contact data.
create table adv.deliveries(
 id uuid primary key default gen_random_uuid(), opportunity uuid unique not null,
 campaign_id uuid not null references adv.campaigns, host_id text not null, area_id text not null,
 car_ids text[] not null, device text not null check(device in ('mobile','tablet','desktop','unknown')),
 served_at timestamptz not null default clock_timestamp(), repeats int not null default 0
);
create index deliveries_by_campaign on adv.deliveries(campaign_id,served_at);
create table adv.events(
 id uuid primary key, delivery_id uuid not null references adv.deliveries,
 kind text not null check(kind in ('impression','click','storefront_view','vehicle_click','vehicle_view','whatsapp_click','phone_click','share')),
 car_id text, occurred_at timestamptz not null default clock_timestamp()
);
create unique index adv_event_once on adv.events(delivery_id,kind,
 (case when kind in ('vehicle_view','vehicle_click') then car_id else null end)) nulls not distinct;
create index adv_event_time on adv.events(occurred_at);
create table adv.audit_log(
 id bigint generated always as identity primary key, actor uuid not null,
 at_time timestamptz not null default now(), entity text not null, entity_id text not null,
 action text not null, previous_value text, next_value text, reason text
);
create trigger immutable before update or delete on adv.audit_log for each row execute function adv.immutable();
alter table adv.deliveries enable row level security;
alter table adv.events enable row level security;
alter table adv.audit_log enable row level security;
revoke all on adv.deliveries,adv.events,adv.audit_log from public,anon,authenticated;

create function public.adv_deliver(opportunity uuid,location_name text,latitude float8,longitude float8,
 eligible text[],pickup date default null,dropoff date default null,device text default 'unknown')
returns jsonb language plpgsql security definer set search_path='' as $$
declare ad jsonb; delivery uuid; campaign uuid;
begin
 ad:=public.adv_serve(opportunity,location_name,latitude,longitude,eligible,pickup,dropoff);
 if ad is null then return null; end if;
 campaign:=(ad->>'campaignId')::uuid;
 insert into adv.deliveries(opportunity,campaign_id,host_id,area_id,car_ids,device)
 select $1,c.id,c.host_id,c.area_id,array(select jsonb_array_elements_text(ad->'carIds')),$8
 from adv.campaigns c join public.hosts h on h.id=c.host_id
 where c.id=campaign and (auth.uid() is null or h.owner_user_id is distinct from auth.uid())
 on conflict on constraint deliveries_opportunity_key do nothing returning id into delivery;
 if delivery is null then
  select d.id into delivery from adv.deliveries d join public.hosts h on h.id=d.host_id
  where d.opportunity=$1 and d.campaign_id=campaign and d.served_at>now()-interval '30 minutes'
   and d.car_ids=array(select jsonb_array_elements_text(ad->'carIds'))
   and (auth.uid() is null or h.owner_user_id is distinct from auth.uid());
 end if;
 return ad||jsonb_build_object('deliveryId',delivery);
end $$;

create function public.adv_track(dlv uuid,eid uuid,kind text,host text,car text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare row_d adv.deliveries; stored uuid;
begin
 if eid is null or kind is null or kind not in ('impression','click','storefront_view','vehicle_click','vehicle_view','whatsapp_click','phone_click','share')
 or (kind in ('vehicle_click','vehicle_view') and car is null) then return false; end if;
 select d.* into row_d from adv.deliveries d join public.hosts h on h.id=d.host_id
 where d.id=dlv and d.host_id=host and d.served_at>clock_timestamp()-interval '30 minutes'
 and (auth.uid() is null or h.owner_user_id is distinct from auth.uid()) for update of d;
 if not found or (car is not null and not(car=any(row_d.car_ids))) then return false; end if;
 if kind not in ('impression','click') and not exists(select from adv.events e where e.delivery_id=dlv and e.kind='click')
 then return false; end if;
 -- A fast click also proves the ad was seen, even before the visibility timer fires.
 if kind='click' then
  insert into adv.events(id,delivery_id,kind,car_id) values(gen_random_uuid(),dlv,'impression',car) on conflict do nothing;
 end if;
 insert into adv.events(id,delivery_id,kind,car_id) values(eid,dlv,kind,car) on conflict do nothing returning id into stored;
 if stored is null and kind in ('click','whatsapp_click','phone_click')
 and not exists(select from adv.events where id=eid) then
  update adv.deliveries set repeats=least(repeats+1,1000000) where id=dlv;
 end if;
 return stored is not null;
end $$;

create function adv.check_operator() returns void language plpgsql stable set search_path='' as $$
begin
 if not exists(select from adv.operators where user_id=auth.uid() and revoked_at is null)
 then raise exception 'FORBIDDEN'; end if;
end $$;
revoke all on function adv.check_operator() from public,anon,authenticated;

-- Inclusive dates in Rome. Counts are separate from the cost of the purchased service days.
create function public.adv_report(h text,date_from date,date_to date,cid uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if h is null then perform adv.check_operator(); else perform adv.check_owner(h); end if;
 if date_from is null or date_to is null or date_to-date_from not between 0 and 365 then raise exception 'INVALID_RANGE'; end if;
 with selected as (
  select c.id,c.format,c.host_id,c.area_id from adv.campaigns c
  where (h is null or c.host_id=h) and (cid is null or c.id=cid)
 ), facts as (
  select s.id,s.host_id,s.format,s.area_id,d.device,e.car_id,e.kind,e.occurred_at at time zone 'Europe/Rome' local_time
  from selected s join adv.deliveries d on d.campaign_id=s.id join adv.events e on e.delivery_id=d.id
  where e.occurred_at>=date_from::timestamp at time zone 'Europe/Rome'
  and e.occurred_at<(date_to+1)::timestamp at time zone 'Europe/Rome'
 ), rows as (
  select id as "campaignId",host_id as "hostId",area_id as "areaId",format,device,car_id as "carId",
  local_time::date as "day",extract(hour from local_time)::int as "hour",kind,count(*) as count
  from facts group by 1,2,3,4,5,6,7,8,9
 ), costs as (
  select o.campaign_id as "campaignId",a.service_day as "day",a.google+a.internal as "scheduledCents"
  from selected s join adv.orders o on o.campaign_id=s.id join adv.allocations a on a.order_id=o.id
  where a.service_day between date_from and date_to
 ), totals as (
  select count(*) filter(where kind='impression') impressions,count(*) filter(where kind='click') clicks,
   count(*) filter(where kind='whatsapp_click') whatsapp,count(*) filter(where kind='phone_click') phone,
   count(*) filter(where kind='storefront_view') visits from facts
 )
 select jsonb_build_object('rows',coalesce((select jsonb_agg(r) from rows r),'[]'),
 'schedule',coalesce((select jsonb_agg(k) from costs k),'[]'),
 'totals',to_jsonb(t)||jsonb_build_object('contacts',whatsapp+phone,'ctrPercent',round(100.0*clicks/nullif(impressions,0),2)))
 into result from totals t;
 return result;
end $$;

create function public.adv_anomalies(days int default 7) returns setof jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform adv.check_operator();
 if days is null or days not between 1 and 90 then raise exception 'INVALID_RANGE'; end if;
 return query
 select jsonb_build_object('kind','repeated_click','campaignId',d.campaign_id,'deliveryId',d.id,'count',d.repeats,'at',d.served_at)
 from adv.deliveries d where d.repeats>=3 and d.served_at>=now()-make_interval(days=>days)
 union all
 select jsonb_build_object('kind','no_impressions','campaignId',c.id,'since',c.starts)
 from adv.campaigns c join adv.orders o on o.campaign_id=c.id and o.revision=c.revision
 where c.status in ('scheduled','active') and (now() at time zone 'Europe/Rome')::date between c.starts+1 and c.starts+c.days-1
 and not exists(select from adv.deliveries d join adv.events e on e.delivery_id=d.id
 where d.campaign_id=c.id and e.kind='impression' and e.occurred_at>=now()-make_interval(days=>days));
end $$;

create function public.adv_moderate(cid uuid,r int,action text,reason text)
returns text language plpgsql security definer set search_path='' as $$
declare c adv.campaigns; next_state text;
begin
 perform adv.check_operator();
 if nullif(trim(reason),'') is null or length(reason)>500 then raise exception 'REASON_REQUIRED'; end if;
 select * into c from adv.campaigns where id=cid and revision=r for update;
 if not found then raise exception 'CONFLICT'; end if;
 if action in ('approve','reject','request_changes') and c.status='review' then
  perform adv.review_campaign(cid,r,action='approve',reason);
 elsif action='suspend' and c.status in ('scheduled','active','paused') then
  update adv.campaigns set status='suspended',reason=$4 where id=cid;
 elsif action='restore' and c.status='suspended' and c.starts+c.days>(now() at time zone 'Europe/Rome')::date then
  select previous_value into next_state from adv.audit_log l where entity_id=cid::text and l.action='suspend' order by id desc limit 1;
  update adv.campaigns set status=coalesce(next_state,'paused'),reason=null where id=cid;
 else raise exception 'INVALID_TRANSITION'; end if;
 update adv.wizard set revision=revision+1,updated_at=now() where id=cid;
 select status into next_state from adv.campaigns where id=cid;
 insert into adv.audit_log(actor,entity,entity_id,action,previous_value,next_value,reason)
 values(auth.uid(),'campaign',cid::text,$3,c.status,next_state,$4);
 return next_state;
end $$;
revoke all on function public.adv_report(text,date,date,uuid),public.adv_anomalies(int),public.adv_moderate(uuid,int,text,text) from public,anon;
grant execute on function public.adv_report(text,date,date,uuid),public.adv_anomalies(int),public.adv_moderate(uuid,int,text,text) to authenticated;
grant execute on function public.adv_deliver(uuid,text,float8,float8,text[],date,date,text),public.adv_track(uuid,uuid,text,text,text) to anon,authenticated;
notify pgrst,'reload schema';
