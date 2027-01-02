create table adv.host_storefronts(
 host_id text primary key references public.hosts(id) on delete cascade,
 draft jsonb, published jsonb, revision int not null default 0,
 updated_at timestamptz not null default now(), published_at timestamptz
);
create table adv.host_storefront_slugs(
 slug text primary key, host_id text not null references adv.host_storefronts on delete cascade
);
alter table adv.host_storefronts enable row level security;
alter table adv.host_storefront_slugs enable row level security;
revoke all on adv.host_storefronts,adv.host_storefront_slugs from public,anon,authenticated;

create function adv.check_owner(h text) returns void language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.hosts where id=h and owner_user_id=auth.uid())
 then raise exception 'FORBIDDEN'; end if;
end $$;
revoke all on function adv.check_owner(text) from public,anon,authenticated;

create function public.my_storefront(h text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform adv.check_owner(h);
 return (select jsonb_build_object('draft',draft,'published',published,'revision',revision,
 'publishedAt',published_at,'updatedAt',updated_at) from adv.host_storefronts where host_id=h);
end $$;

create function public.storefront_slug_available(h text,s text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform adv.check_owner(h);
 return not exists(select 1 from public.hosts where id=s and id<>h)
 and not exists(select 1 from adv.host_storefront_slugs where slug=s and host_id<>h);
end $$;

create function adv.validate_store(h text,v jsonb) returns void language plpgsql set search_path='' as $$
declare k text; slot jsonb; last_end text; s text:=v->>'slug';
begin
 if v is null or jsonb_typeof(v)<>'object' or octet_length(v::text)>4000000
 or v - array['slug','tagline','description','foundedYear','logoUrl','coverUrl','contacts','locations','hours','featuredCarIds'] <> '{}'::jsonb
 or s is null or length(s) not between 3 and 60 or s !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
 or s in ('admin','api','nuovo','modifica','anteprima','cerca','moviq','noleggia','vetrina')
 or length(v->>'tagline')>90 or length(v->>'description')>1500
 or (v->>'foundedYear')::int not between 1900 and extract(year from now())
 or jsonb_typeof(v->'contacts') is distinct from 'object'
 or (v->'contacts') - array['phone','whatsapp','email','showEmail'] <> '{}'::jsonb
 or jsonb_array_length(v->'locations')>5 or jsonb_array_length(v->'featuredCarIds')>4
 or exists(select from jsonb_array_elements(v->'locations') l where coalesce(trim(l->>'label'),'')=''
 or coalesce(trim(l->>'city'),'')||coalesce(trim(l->>'address'),'')='')
 or exists(select from jsonb_array_elements_text(v->'featuredCarIds') f(id)
 where not exists(select from public.cars c where c.id=f.id and c.host_id=h and c.status='active'))
 then raise exception 'INVALID_INPUT'; end if;
 foreach k in array array['phone','whatsapp'] loop
  if coalesce(v->'contacts'->>k,'') !~ '^([+]?[0-9 ()-]{6,24})?$' then raise exception 'INVALID_INPUT'; end if;
 end loop;
 if v#>'{contacts,showEmail}'='true'::jsonb and coalesce(v#>>'{contacts,email}','') !~ '^[^ @]+@[^ @]+[.][^ @]+$'
 then raise exception 'INVALID_INPUT'; end if;
 foreach k in array array['logoUrl','coverUrl'] loop
  if coalesce(v->>k,'') !~ '^(data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|https://res[.]cloudinary[.]com/[^ ]+)?$'
  then raise exception 'INVALID_IMAGE'; end if;
 end loop;
 for k in select jsonb_object_keys(v->'hours') loop
  if k not in ('mon','tue','wed','thu','fri','sat','sun') or jsonb_array_length(v->'hours'->k)>2 then raise exception 'INVALID_INPUT'; end if;
  last_end:='00:00';
  for slot in select jsonb_array_elements(v->'hours'->k) loop
   if coalesce(slot->>'from','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
   or coalesce(slot->>'to','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
   or slot->>'from'<last_end or slot->>'from'>=slot->>'to' then raise exception 'INVALID_INPUT'; end if;
   last_end:=slot->>'to';
  end loop;
 end loop;
 if not public.storefront_slug_available(h,s) then raise exception 'SLUG_TAKEN'; end if;
end $$;
revoke all on function adv.validate_store(text,jsonb) from public,anon,authenticated;

create function public.save_storefront_draft(h text,v jsonb,r integer) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform adv.check_owner(h);
 perform adv.validate_store(h,v);
 insert into adv.host_storefronts(host_id) values(h) on conflict do nothing;
 update adv.host_storefronts set draft=v,revision=revision+1,updated_at=now() where host_id=h and revision=r;
 if not found then raise exception 'CONFLICT'; end if;
 return public.my_storefront(h);
end $$;

create function public.publish_storefront(h text,r integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare v jsonb;
begin
 perform adv.check_owner(h);
 select draft into v from adv.host_storefronts where host_id=h and revision=r for update;
 if not found then raise exception 'CONFLICT'; end if;
 perform adv.validate_store(h,v);
 insert into adv.host_storefront_slugs values(v->>'slug',h) on conflict do nothing;
 if not exists(select from adv.host_storefront_slugs where slug=v->>'slug' and host_id=h) then raise exception 'SLUG_TAKEN'; end if;
 if v#>'{contacts,showEmail}' is distinct from 'true'::jsonb then v:=v #- '{contacts,email}'; end if;
 update adv.host_storefronts set published=v,published_at=now(),updated_at=now(),revision=revision+1 where host_id=h;
 return public.my_storefront(h);
end $$;

create function public.storefront_by_slug(s text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('hostId',f.host_id,'published',f.published,'canonicalSlug',f.published->>'slug')
 from adv.host_storefronts f join public.hosts_public h on h.id=f.host_id
 where f.published is not null and (f.host_id=s or exists(select from adv.host_storefront_slugs a where a.host_id=f.host_id and a.slug=s))
 order by (f.host_id=s) desc limit 1
$$;
create function public.storefront_index() returns table(slug text) language sql stable security definer set search_path='' as $$
 select f.published->>'slug' from adv.host_storefronts f join public.hosts_public h on h.id=f.host_id where f.published is not null order by 1
$$;
revoke all on function public.my_storefront(text),public.storefront_slug_available(text,text),public.save_storefront_draft(text,jsonb,int),public.publish_storefront(text,int) from public,anon,authenticated;
grant execute on function public.my_storefront(text),public.storefront_slug_available(text,text),public.save_storefront_draft(text,jsonb,int),public.publish_storefront(text,int) to authenticated;
grant execute on function public.storefront_by_slug(text),public.storefront_index() to anon,authenticated;
notify pgrst,'reload schema';
