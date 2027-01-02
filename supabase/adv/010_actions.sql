create table adv.dashboard_actions(
 request_id uuid primary key, actor uuid not null, payload jsonb not null, result jsonb not null,
 created_at timestamptz not null default clock_timestamp()
);
alter table adv.dashboard_actions enable row level security;
revoke all on adv.dashboard_actions from public,anon,authenticated;

create function public.adv_action(op text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare req uuid:=(p->>'requestId')::uuid; who uuid:=auth.uid(); target text:=p->>'id';
 act text:=p->>'action'; note text:=trim(concat_ws(' ',p->>'reasonCode',p->>'note'));
 old text; result_doc jsonb; prior adv.dashboard_actions; payload_doc jsonb:=jsonb_build_object('op',op,'p',p);
begin
 perform adv.check_operator();
 if req is null or target is null or length(note)>500 then raise exception 'INVALID_INPUT';end if;
 perform pg_advisory_xact_lock(hashtextextended(req::text,0));
 select * into prior from adv.dashboard_actions where request_id=req;
 if found then
  if prior.actor<>who or prior.payload<>payload_doc then raise exception 'CONFLICT';end if;
  return prior.result;
 end if;
 if op='campaign' then
  result_doc:=jsonb_build_object('status',public.adv_moderate(target::uuid,(p->>'expectedRevision')::int,
   case when act='reactivate' then 'restore' else act end,coalesce(nullif(note,''),case when act in ('approve','reactivate') then act end)));
 elsif op='anomaly' then
  perform pg_advisory_xact_lock(hashtextextended(target,1));
  if not exists(select from public.adv_anomalies(90) a where coalesce(a->>'deliveryId',a->>'campaignId')=target)
   and not exists(select from adv.audit_log where entity='anomaly' and entity_id=target) then raise exception 'NOT_FOUND';end if;
  select next_value into old from adv.audit_log where entity='anomaly' and entity_id=target order by id desc limit 1;
  old:=coalesce(old,'open');
  result_doc:=case when act='take' and old='open' then '{"status":"in_progress"}'::jsonb
   when act='resolve' and old<>'resolved' and length(note)>=5 then '{"status":"resolved"}'::jsonb
   when act='reopen' and old='resolved' then '{"status":"open"}'::jsonb end;
  if result_doc is null then raise exception 'INVALID_TRANSITION';end if;
  insert into adv.audit_log(actor,entity,entity_id,action,previous_value,next_value,reason)
  values(who,'anomaly',target,act,old,result_doc->>'status',note);
 else raise exception 'INVALID_INPUT';end if;
 insert into adv.dashboard_actions(request_id,actor,payload,result) values(req,who,payload_doc,result_doc);
 return result_doc;
end $$;
create function public.adv_cases() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform adv.check_operator();
 return (with alerts as (select coalesce(a->>'deliveryId',a->>'campaignId') id,a from public.adv_anomalies(90) a)
 select coalesce(jsonb_agg(a||jsonb_build_object('id',id,'history',coalesce((select jsonb_agg(jsonb_build_object(
 'action',l.action,'at',l.at_time,'operator',u.email,'note',l.reason,'status',l.next_value) order by l.id)
 from adv.audit_log l join auth.users u on u.id=l.actor where l.entity='anomaly' and l.entity_id=alerts.id),'[]'))),'[]') from alerts);
end $$;
revoke all on function public.adv_action(text,jsonb),public.adv_cases() from public,anon;
grant execute on function public.adv_action(text,jsonb),public.adv_cases() to authenticated;
notify pgrst,'reload schema';
