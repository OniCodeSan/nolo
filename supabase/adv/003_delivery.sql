alter table adv.areas add column lat double precision check(lat between 35 and 48),
 add column lng double precision check(lng between 6 and 19), add column label text;
alter table adv.campaigns add column radius_km integer not null default 10 check(radius_km between 1 and 100),
 add column name text not null default '' check(length(name)<=100),
 add column title text not null default '' check(length(title)<=60),
 add column description text not null default '' check(length(description)<=150),
 add column image_url text check(image_url ~ '^https://res[.]cloudinary[.]com/[^[:space:]]+$'),
 add column destination text not null default 'store' check(destination in ('store','vehicle')),
 add column cta text not null default 'Scopri di più' check(cta in ('Scopri di più','Vedi le auto','Scopri l’offerta','Visita l’autonoleggio','Verifica disponibilità')),
 add column reason text;
alter table adv.campaign_cars add column position int not null default 0;
create index adv_host_campaigns on adv.campaigns(host_id);
create index adv_delivery_candidates on adv.campaigns(area_id,starts) where status in ('active','scheduled');

create function public.adv_areas() returns table(id text,label text,lat float8,lng float8)
language sql stable security definer set search_path='' as $$
 select id,label,lat,lng from adv.areas where enabled and lat is not null and lng is not null order by label
$$;

create function public.adv_list(h text) returns setof jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform adv.check_owner(h);
 return query select jsonb_build_object('campaignId',c.id,'revision',c.revision,'name',c.name,'format',c.format,
 'areaId',c.area_id,'radiusKm',c.radius_km,'startDate',c.starts,'days',c.days,'dailyCents',c.daily_cents,
 'totalCents',c.days*c.daily_cents,'title',c.title,'description',c.description,'imageUrl',c.image_url,
 'destination',c.destination,'cta',c.cta,'reason',c.reason,
 'status',case when c.status in ('scheduled','active','paused') and c.starts+c.days<=d then 'ended'
 when c.status='scheduled' and c.starts<=d then 'active' else c.status end,
 'carIds',coalesce((select jsonb_agg(car_id order by position) from adv.campaign_cars where campaign_id=c.id),'[]'::jsonb))
 from adv.campaigns c cross join (select (now() at time zone 'Europe/Rome')::date d) t where c.host_id=h order by c.starts desc,c.id;
end $$;

-- Client supplies a fresh UUID on creation and expected revision 0. No user-supplied price totals.
create function public.adv_save(h text,cid uuid,r int,v jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c adv.campaigns; ids jsonb:=coalesce(v->'carIds','[]'::jsonb);
begin
 perform adv.check_owner(h);
 if not exists(select from adv.areas where id=v->>'areaId' and enabled and lat is not null and lng is not null)
 or nullif(trim(v->>'name'),'') is null or jsonb_typeof(ids)<>'array' or jsonb_array_length(ids)>100
 or (v->>'startDate')::date < (now() at time zone 'Europe/Rome')::date
 or (v->>'format'='vehicle' and jsonb_array_length(ids)<>1)
 or (v->>'format'='fleet' and jsonb_array_length(ids)<2)
 or (v->>'format'='brand' and jsonb_array_length(ids)>0)
 or (v->>'destination'='vehicle' and jsonb_array_length(ids)<>1)
 or (v->>'format'='display' and (v->>'imageUrl' is null or nullif(trim(v->>'title'),'') is null))
 then raise exception 'INVALID_INPUT'; end if;
 if r=0 then
  insert into adv.campaigns(id,host_id,area_id,format,starts,days,daily_cents)
  values(cid,h,v->>'areaId',v->>'format',(v->>'startDate')::date,(v->>'days')::int,(v->>'dailyCents')::bigint)
  on conflict do nothing;
  if not found then raise exception 'CONFLICT'; end if;
 end if;
 update adv.campaigns set name=v->>'name',area_id=v->>'areaId',format=v->>'format',starts=(v->>'startDate')::date,
 days=(v->>'days')::int,daily_cents=(v->>'dailyCents')::bigint,radius_km=(v->>'radiusKm')::int,
 title=coalesce(v->>'title',''),description=coalesce(v->>'description',''),image_url=v->>'imageUrl',
 destination=coalesce(v->>'destination',case when v->>'format'='vehicle' then 'vehicle' else 'store' end),
 cta=coalesce(v->>'cta','Scopri di più'),revision=r+1
 where id=cid and host_id=h and status='draft' and revision=greatest(1,r) and r>=0 returning * into c;
 if not found then raise exception 'CONFLICT'; end if;
 delete from adv.campaign_cars where campaign_id=cid;
 insert into adv.campaign_cars(campaign_id,car_id,position)
 select cid,value,ordinality from jsonb_array_elements_text(ids) with ordinality;
 return jsonb_build_object('campaignId',cid,'revision',c.revision,'totalCents',c.days*c.daily_cents,'status',c.status);
end $$;

create function public.adv_action(h text,cid uuid,r int,action text) returns text
language plpgsql security definer set search_path='' as $$
declare c adv.campaigns; d date:=(now() at time zone 'Europe/Rome')::date; next_state text;
begin
 perform adv.check_owner(h);
 select * into c from adv.campaigns where id=cid and host_id=h and revision=r for update;
 if not found then raise exception 'CONFLICT'; end if;
 if action='delete' and c.status='draft' then
  delete from adv.campaign_cars where campaign_id=cid;
  delete from adv.campaigns where id=cid;
  return 'deleted';
 elsif action='submit' and c.status='draft' and c.starts>=d then next_state:='review';
 elsif action='pause' and c.status in ('active','scheduled') and d>=c.starts and d<c.starts+c.days then next_state:='paused';
 elsif action='resume' and c.status='paused' and d>=c.starts and d<c.starts+c.days then next_state:='active';
 else raise exception 'INVALID_TRANSITION'; end if;
 update adv.campaigns set status=next_state,reason=null where id=cid;
 return next_state;
end $$;

-- Moderation is server only. Never expose payment or approval to an advertiser.
create function adv.review_campaign(cid uuid,r int,approved boolean,note text) returns void
language plpgsql set search_path='' as $$
begin
 update adv.campaigns set status=case when approved then 'approved' else 'draft' end,
 reason=case when approved then null else note end
 where id=cid and revision=r and status='review' and (approved or nullif(trim(note),'') is not null);
 if not found then raise exception 'CONFLICT'; end if;
end $$;
revoke all on function adv.review_campaign(uuid,int,boolean,text) from public,anon,authenticated;

-- One weighted interval per campaign. The sum of intervals per owner is independent of fleet size.
create function public.adv_serve(opportunity uuid,location_name text,latitude float8,longitude float8,
 eligible text[],pickup date default null,dropoff date default null)
returns jsonb language sql stable security definer set search_path='' as $$
with clock as (select (now() at time zone 'Europe/Rome')::date d),
candidates as (
 select c.*,v.ids from adv.campaigns c join adv.areas a on c.area_id=a.id and a.enabled
 join adv.orders o on o.campaign_id=c.id and o.revision=c.revision and o.host_id=c.host_id
 join clock on true join adv.allocations al on al.order_id=o.id and al.service_day=d
 cross join lateral (
  select array_agg(car.id order by m.position,car.id) ids
  from public.cars_public car left join adv.campaign_cars m on m.campaign_id=c.id and m.car_id=car.id
  where car.host_id=c.host_id and car.id=any(eligible) and car.status='active'
  and (m.car_id is not null or (c.format in ('brand','display') and not exists(select from adv.campaign_cars z where z.campaign_id=c.id)))
  and (pickup is null or not exists(select from public.bookings b where b.car_id=car.id and b.status='confirmed'
     and b.date_from<dropoff and b.date_to>pickup))
 ) v
 where c.status in ('scheduled','active') and d>=c.starts and d<c.starts+c.days
 and o.total=c.daily_cents*c.days and al.google+al.internal=c.daily_cents
 and v.ids is not null and opportunity is not null and cardinality(eligible) between 1 and 5000
 and ((pickup is null and dropoff is null) or pickup<dropoff)
 and case when latitude is null and longitude is null then
   lower(trim(split_part(location_name,',',1)))=lower(trim(a.label)) and trim(location_name)<>''
 else latitude between 35 and 48 and longitude between 6 and 19 and
  6371*acos(least(1::float8,greatest(-1::float8,sin(radians(latitude))*sin(radians(a.lat))+
  cos(radians(latitude))*cos(radians(a.lat))*cos(radians(longitude-a.lng)))))<=c.radius_km
  and a.lat is not null and a.lng is not null end
), weighted as (
 select *,sum(daily_cents) over(order by id) edge,sum(daily_cents) over() total_weight from candidates
), winner as (
 select * from weighted where edge>mod(abs(hashtextextended(opportunity::text,0)::numeric),total_weight)
 order by edge limit 1
)
select jsonb_build_object('campaignId',id,'deliveryId',opportunity,'format',format,'carIds',ids,
 'hostId',host_id,'title',title,'description',description,'imageUrl',image_url,'cta',cta,
 'destination',destination,'label','Sponsorizzato') from winner
$$;
revoke all on function public.adv_list(text), public.adv_save(text,uuid,int,jsonb), public.adv_action(text,uuid,int,text), public.adv_areas() from public,anon;
grant execute on function public.adv_list(text), public.adv_save(text,uuid,int,jsonb), public.adv_action(text,uuid,int,text), public.adv_areas() to authenticated;
revoke all on function public.adv_serve(uuid,text,float8,float8,text[],date,date) from public;
grant execute on function public.adv_serve(uuid,text,float8,float8,text[],date,date) to anon,authenticated;
notify pgrst,'reload schema';

create or replace function adv.refresh_pool(zone text, d date) returns void language plpgsql set search_path='' as $$
begin
 insert into adv.area_days(area_id,service_day) values(zone,d) on conflict do nothing;
 perform 1 from adv.area_days where area_id=zone and service_day=d for update;
 update adv.area_days set reserved=(
  select coalesce(sum(a.google),0) from adv.allocations a join adv.orders o on a.order_id=o.id
  join adv.campaigns c on c.id=o.campaign_id and c.revision=o.revision
  where o.area_id=zone and a.service_day=d and c.status in ('scheduled','active') and d<=(now() at time zone 'Europe/Rome')::date
 ) where area_id=zone and service_day=d;
end $$;

