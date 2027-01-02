alter table adv.areas add column place jsonb;
create table adv.wizard (
 id uuid primary key, host_id text not null references public.hosts(id),
 revision int not null, payload jsonb not null, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), submitted_at timestamptz
);
alter table adv.wizard enable row level security;
revoke all on adv.wizard from public,anon,authenticated;
create index wizard_owner on adv.wizard(host_id);
-- Local-only inline cropped images. No remote URL accepted by the wizard.
alter table adv.campaigns drop constraint campaigns_image_url_check;
alter table adv.campaigns add constraint campaigns_image_url_check check(
 image_url ~ '^https://res[.]cloudinary[.]com/[^[:space:]]+$' or
 (length(image_url)<=2800000 and image_url ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'));
create function public.adv_places() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(place order by label),'[]') from adv.areas where enabled and place is not null
$$;
create function public.adv_wizard_list(h text) returns setof jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform adv.check_owner(h);
 return query select w.payload || jsonb_build_object('id',w.id,'revision',w.revision,
 'status',coalesce(l.doc->>'status','draft'),'createdAt',w.created_at,'updatedAt',w.updated_at,'submittedAt',w.submitted_at,
 'review',case when c.status='draft' then jsonb_build_object('reason',c.reason) end,
 'suspension',case when c.status='suspended' then jsonb_build_object('reason',c.reason) end,
 'payment',jsonb_build_object('status',case when o.id is null then 'none' else 'paid' end),
 'period',case when o.id is not null then jsonb_build_object('start',c.starts,'endExclusive',c.starts+c.days) end)
 from adv.wizard w left join adv.campaigns c on c.id=w.id and c.host_id=h
 left join adv.orders o on o.campaign_id=c.id and o.revision=c.revision
 left join public.adv_list(h) l(doc) on l.doc->>'campaignId'=w.id::text
 where w.host_id=h order by w.updated_at desc;
end $$;

create function public.adv_wizard(h text,cid uuid,r int,op text,v jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare w adv.wizard; c adv.campaigns; dest jsonb; cr jsonb; ids jsonb; f text; day date;
begin
 perform adv.check_owner(h);
 perform pg_advisory_xact_lock(hashtextextended(cid::text,42));
 select * into w from adv.wizard where id=cid for update;
 select * into c from adv.campaigns where id=cid for update;
 if r is distinct from coalesce(w.revision,0) or (w.id is not null and w.host_id<>h)
 or (c.id is not null and (c.host_id<>h or w.id is null)) then raise exception 'CONFLICT'; end if;
 if op in ('pause','resume') then
  perform public.adv_action(h,cid,c.revision,op);
  update adv.wizard set revision=revision+1,updated_at=now() where id=cid;
 else
  if c.id is not null and c.status<>'draft' then raise exception 'NOT_EDITABLE'; end if;
  if op='delete' then
   if c.id is not null then perform public.adv_action(h,cid,c.revision,'delete'); end if;
   delete from adv.wizard where id=cid and host_id=h;
   return null;
  end if;
  if op='submit' then v:=w.payload; end if;
  cr:=v->'creative'; dest:=cr->'destination'; f:=v->>'format'; ids:=v->'carIds';
  if v is null or octet_length(v::text)>2900000 or v-array['name','format','carIds','creative','area','schedule','dailyCents']<>'{}'::jsonb
  or jsonb_typeof(ids) is distinct from 'array' or jsonb_array_length(ids)>6
  or f not in ('vehicle','fleet','display','brand') or length(v->>'name')>80 or length(cr->>'title')>60 or length(cr->>'description')>150
  or concat_ws(' ',v->>'name',cr->>'title',cr->>'description') ~* '(https?:|ftp:|mailto:|www[.]|//|@|[a-z0-9-]+[.](it|com|net|org|eu|info|biz|io|me|app|shop|store|online|site|link|ly)\M)'
  or (cr->>'imageUrl' is not null and cr->>'imageUrl' !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$')
  then raise exception 'INVALID_INPUT'; end if;
  if dest->>'type' is null or dest->>'type' not in ('vehicle','fleet','store')
  or dest-array['type','carId']<>'{}'::jsonb or cr-array['destination','imageUrl','title','description','cta']<>'{}'::jsonb
  then raise exception 'INVALID_DESTINATION'; end if;
  if exists(select from jsonb_array_elements_text(ids||jsonb_build_array(dest->>'carId')) t(id)
   where t.id is not null and not exists(select from public.cars_public car where car.host_id=h and car.id=t.id and car.status='active'))
  then raise exception 'INVALID_CAR'; end if;
  if op='save' then
   insert into adv.wizard(id,host_id,payload,revision) values(cid,h,v,1)
   on conflict(id) do update set payload=excluded.payload,revision=adv.wizard.revision+1,updated_at=now();
  elsif op='submit' then
   day:=case v#>>'{schedule,startMode}' when 'asap' then (now() at time zone 'Europe/Rome')::date
    when 'date' then (v#>>'{schedule,startDate}')::date end;
   if day is null or (v#>>'{schedule,startMode}'='date' and day<=(now() at time zone 'Europe/Rome')::date)
   or (v->>'dailyCents')::int not between 300 and 50000 or (v#>>'{schedule,days}')::int not between 7 and 90
   or (v#>>'{area,radiusKm}')::int not in (5,10,20,30,50)
   or (f='vehicle' and (dest->>'type'<>'vehicle' or dest->>'carId' is distinct from ids->>0))
   or (f='fleet' and dest->>'type'<>'fleet') or (f='brand' and dest->>'type'<>'store')
   or (f='display' and (jsonb_array_length(ids)<>0 or dest->>'type'='vehicle' and dest->>'carId' is null))
   then raise exception 'INVALID_INPUT'; end if;
   if f='display' and dest->>'type'='vehicle' then ids:=jsonb_build_array(dest->>'carId'); end if;
   perform public.adv_save(h,cid,coalesce(c.revision,0),jsonb_build_object('name',v->>'name','format',f,'carIds',ids,
    'areaId',v#>>'{area,placeId}','radiusKm',v#>>'{area,radiusKm}','startDate',day,'days',v#>>'{schedule,days}',
    'dailyCents',v->>'dailyCents','title',cr->>'title','description',cr->>'description','imageUrl',cr->>'imageUrl',
    'destination',case when dest->>'type'='vehicle' then 'vehicle' else 'store' end,
    'cta',case cr->>'cta' when 'see_offer' then 'Scopri l’offerta' when 'see_cars' then 'Vedi le auto'
      when 'visit_store' then 'Visita l’autonoleggio' when 'check_availability' then 'Verifica disponibilità'
      when 'learn_more' then 'Scopri di più' else 'invalid' end));
   perform public.adv_action(h,cid,coalesce(c.revision,0)+1,'submit');
   update adv.wizard set submitted_at=now(),updated_at=now(),revision=revision+1 where id=cid;
  else raise exception 'INVALID_INPUT'; end if;
 end if;
 return (select doc from public.adv_wizard_list(h) doc where doc->>'id'=cid::text);
end $$;
revoke execute on function public.adv_save(text,uuid,int,jsonb),public.adv_action(text,uuid,int,text) from authenticated;
revoke all on function public.adv_wizard(text,uuid,int,text,jsonb),public.adv_wizard_list(text),public.adv_places() from public,anon;
grant execute on function public.adv_wizard(text,uuid,int,text,jsonb),public.adv_wizard_list(text),public.adv_places() to authenticated;
notify pgrst,'reload schema';
