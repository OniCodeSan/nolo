create function public.adv_host_data(h text,cid uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform adv.check_owner(h);
 return jsonb_build_object('campaigns',coalesce((select jsonb_agg(x) from public.adv_list(h) x),'[]'),
 'payments',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'campaignId',c.id,'campaignName',c.name,
 'amountCents',o.total,'paidAt',o.paid_at,'status','paid')) from adv.orders o join adv.campaigns c on c.id=o.campaign_id where o.host_id=h),'[]'),
 'history',coalesce((select jsonb_agg(jsonb_build_object('at',a.at_time,'status',a.next_value))
 from adv.audit_log a join adv.campaigns c on c.id::text=a.entity_id where a.entity='campaign' and c.host_id=h and c.id=cid),'[]'));
end $$;

create function public.adv_operations(f date,t date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare today date:=(now() at time zone 'Europe/Rome')::date;
begin
 perform adv.check_operator();
 if f is null or t is null or t-f not between 0 and 365 then raise exception 'INVALID_INPUT';end if;
 return jsonb_build_object('registeredHosts',(select count(*) from public.hosts),
 'traffic',(select coalesce(jsonb_agg(x),'[]') from (
 select (e.occurred_at at time zone 'Europe/Rome')::date as "day",e.kind,d.campaign_id as "campaignId",count(*) as count
 from adv.events e join adv.deliveries d on d.id=e.delivery_id
 where (e.occurred_at at time zone 'Europe/Rome')::date between f and t group by 1,2,3)x),
 'campaigns',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'revision',c.revision,'format',c.format,
 'status',case when c.status in ('scheduled','active','paused') and c.starts+c.days<=today then 'ended'
 when c.status='scheduled' and c.starts<=today then 'active' else c.status end,
 'advertiser',jsonb_build_object('id',h.id,'name',h.name,'city',h.city,'verification',case when h.verified then 'verified' else 'pending' end,
 'signupAt',h.created_at,'fleet',(select count(*) from public.cars v where v.host_id=h.id and v.status='active')),
 'area',jsonb_build_object('placeId',a.id,'label',a.label,'radiusKm',c.radius_km),
 'dailyCents',c.daily_cents,'days',c.days,'totalCents',c.days*c.daily_cents,'start',c.starts,'end',c.starts+c.days-1,
 'period',jsonb_build_object('endExclusive',c.starts+c.days),'submittedAt',w.submitted_at,'updatedAt',w.updated_at,
 'payment',jsonb_build_object('status',case when o.id is null then 'none' else 'paid' end,'paidAt',o.paid_at),
 'creative',w.payload->'creative','destination',c.destination,'cars',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'brand',v.brand,'model',v.model,'status',v.status) order by m.position)
 from adv.campaign_cars m join public.cars v on v.id=m.car_id where m.campaign_id=c.id),'[]'),
 'history',coalesce((select jsonb_agg(jsonb_build_object('at',l.at_time,'status',l.next_value,'reason',l.reason) order by l.id)
 from adv.audit_log l where l.entity='campaign' and l.entity_id=c.id::text),'[]')) order by w.submitted_at)
 from adv.campaigns c join public.hosts h on h.id=c.host_id join adv.areas a on a.id=c.area_id
 left join adv.wizard w on w.id=c.id left join adv.orders o on o.campaign_id=c.id and o.revision=c.revision),'[]'));
end $$;

create function public.adv_accounting() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform adv.require_super();
 return (with moves as (
 select id as oid,id::text as ref,'purchase' as kind,total as cents,paid_at as stamp from adv.orders
 union all select order_id,event_key,case destination when 'internal' then 'internal_share' else 'google_reserve' end,cents,created_at from adv.ledger
 ), checked as (
 select m.*,o.campaign_id,c.name,o.host_id,h.name as advertiser,o.area_id,a.label,c.starts+c.days-1 as last_day,
 array_remove(array[case when sum(m.cents) filter(where kind<>'purchase') over(partition by oid) is distinct from o.total
 or coalesce(sum(m.cents) filter(where kind='google_reserve') over(partition by oid),0)<>o.google then 'difference' end,
 case when count(*) over(partition by oid,kind)>1 then 'duplicate' end,
 case when kind='google_reserve' and exists(select from adv.allocations x left join adv.area_days d on d.area_id=o.area_id and d.service_day=x.service_day
 where x.order_id=oid and x.service_day<(now() at time zone 'Europe/Rome')::date and x.google>0 and d.spent is null) then 'unreconciled' end],null) flags
 from moves m join adv.orders o on o.id=oid join adv.campaigns c on c.id=o.campaign_id join public.hosts h on h.id=o.host_id join adv.areas a on a.id=o.area_id)
 select coalesce(jsonb_agg(jsonb_build_object('id',ref,'ref',ref,'type',kind,'day',(stamp at time zone 'Europe/Rome')::date,
 'status','confirmed','cents',cents,'orderId',oid,'campaignId',campaign_id,'campaignName',name,'advertiserId',host_id,
 'advertiserName',advertiser,'areaId',area_id,'areaLabel',label,'endDay',last_day,'flags',flags) order by stamp desc),'[]') from checked);
end $$;
revoke all on function public.adv_host_data(text,uuid),public.adv_operations(date,date),public.adv_accounting() from public,anon;
grant execute on function public.adv_host_data(text,uuid),public.adv_operations(date,date),public.adv_accounting() to authenticated;
notify pgrst,'reload schema';
