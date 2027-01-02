create or replace function public.adv_anomalies(days int default 7) returns setof jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform adv.check_operator();
 if days is null or days not between 1 and 90 then raise exception 'INVALID_RANGE'; end if;
 return query
 select jsonb_build_object('kind','repeated_click','campaignId',d.campaign_id,'deliveryId',d.id,'count',d.repeats,'at',d.served_at)
 from adv.deliveries d where d.repeats>=3 and d.served_at>=now()-make_interval(days=>$1)
 union all
 select jsonb_build_object('kind','no_impressions','campaignId',c.id,'since',c.starts)
 from adv.campaigns c join adv.orders o on o.campaign_id=c.id and o.revision=c.revision
 where c.status in ('scheduled','active') and (now() at time zone 'Europe/Rome')::date between c.starts+1 and c.starts+c.days-1
 and not exists(select from adv.deliveries d join adv.events e on e.delivery_id=d.id
 where d.campaign_id=c.id and e.kind='impression' and e.occurred_at>=now()-make_interval(days=>$1));
end $$;

create function public.adv_operator_dashboard(date_from date,date_to date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform adv.check_operator();
 if date_from is null or date_to is null or date_to-date_from not between 0 and 365 then raise exception 'INVALID_RANGE'; end if;
 return jsonb_build_object(
 'reviewQueue',coalesce((select jsonb_agg(jsonb_build_object('campaignId',c.id,'revision',c.revision,'hostId',c.host_id,
 'name',c.name,'status',c.status,'reason',c.reason,'format',c.format,'title',c.title,'description',c.description,
 'imageUrl',c.image_url,'areaId',c.area_id,'radiusKm',c.radius_km,'dailyCents',c.daily_cents,'days',c.days,
 'destination',c.destination,'cars',(select jsonb_agg(m.car_id order by m.position) from adv.campaign_cars m where m.campaign_id=c.id)))
 from adv.campaigns c where c.status in ('review','suspended')),'[]'),
 'orders',coalesce((select jsonb_agg(jsonb_build_object('campaignId',o.campaign_id,'hostId',o.host_id,'areaId',o.area_id,
 'paidAt',o.paid_at,'paidCents',o.total,'googleCents',o.google,'internalCents',o.total-o.google,'googleBps',o.bps))
 from adv.orders o where (o.paid_at at time zone 'Europe/Rome')::date between date_from and date_to),'[]'),
 'funds',coalesce((select jsonb_agg(to_jsonb(d)) from adv.area_days d where d.service_day between date_from and date_to),'[]'),
 'audit',coalesce((select jsonb_agg(to_jsonb(a) order by at_time desc) from adv.audit_log a
 where (a.at_time at time zone 'Europe/Rome')::date between date_from and date_to),'[]'),
 'policies',coalesce((select jsonb_agg(to_jsonb(p) order by effective_at desc) from adv.policies p),'[]'));
end $$;
create function public.adv_policy(zone text,rate int,valid_from timestamptz,note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare ref uuid; old_rate int;
begin
 perform adv.check_operator();
 if valid_from < now()-interval '1 minute' then raise exception 'INVALID_DATE'; end if;
 select bps into old_rate from adv.policies where area_id is not distinct from zone and effective_at<=valid_from order by effective_at desc limit 1;
 ref:=adv.set_policy(zone,rate,valid_from,note);
 insert into adv.audit_log(actor,entity,entity_id,action,previous_value,next_value,reason)
 values(auth.uid(),'policy',ref::text,'set_policy',old_rate::text,rate::text,note);
 return ref;
end $$;
revoke all on function public.adv_operator_dashboard(date,date),public.adv_policy(text,int,timestamptz,text) from public,anon;
grant execute on function public.adv_operator_dashboard(date,date),public.adv_policy(text,int,timestamptz,text) to authenticated;
notify pgrst,'reload schema';
