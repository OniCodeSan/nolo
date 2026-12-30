-- Correzioni di sicurezza dal controllo del 30/12/2026. Idempotente, tutto in transazione.
-- Non modifica né cancella dati.
begin;

-- 1) CRITICO: hosts_public è una view "aggiornabile" di proprietà di postgres, che scavalca
--    la RLS, e anon aveva INSERT/UPDATE/DELETE: chiunque, senza login, poteva cambiare
--    telefono, WhatsApp ed email dei noleggiatori o cancellarli. Le view restano in lettura.
revoke insert, update, delete, truncate, references, trigger
  on public.hosts_public, public.cars_public, public.host_subscription_status
  from public, anon, authenticated;

-- 2) KPI interni (ricavi, abbonamenti, prenotazioni) e stato KYC/abbonamento dei noleggiatori
--    leggibili senza login. Il pannello admin usa la funzione admin_kpi_extended(), non la view;
--    host_cars_visibility non è usata dal frontend.
revoke all on public.admin_kpi_extended, public.host_cars_visibility
  from public, anon, authenticated;

-- 3) Il noleggiatore poteva riscrivere ogni colonna delle prenotazioni sulle sue auto (importi,
--    stato, cliente) e, cambiando user_id, leggere il profilo di un altro utente.
--    L'app passa solo dalle RPC (create/accept/decline/complete/cancel_booking).
drop policy if exists "bookings host update" on public.bookings;
revoke insert, update, delete on public.bookings from public, anon, authenticated;

-- 4) hosts: il guard valeva solo sugli UPDATE, quindi un nuovo noleggiatore poteva crearsi già
--    "verificato", in evidenza e con KYC approvato. Mancavano anche is_demo, rating e recensioni.
--    Inoltre annullava in silenzio submit_kyc: la verifica non risultava mai inviata.
create or replace function public.guard_hosts_moderation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    nullif(current_setting('role', true), ''),
    ''
  );
  -- Impostata solo da submit_kyc e solo per la sua transazione.
  v_kyc_submit boolean := coalesce(current_setting('moviq.kyc_submit', true), '') = new.id;
begin
  if v_role = 'service_role' or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status           := 'pending';
    new.verified         := false;
    new.verified_at      := null;
    new.suspended_at     := null;
    new.featured         := false;
    new.is_demo          := false;
    new.rating           := 0;
    new.reviews_count    := 0;
    new.kyc_status       := 'pending';
    new.kyc_submitted_at := null;
    new.kyc_reviewed_at  := null;
    new.kyc_reviewed_by  := null;
    new.kyc_rejection_reason := null;
    new.moderation_notes := null;
    new.max_images       := 100;
    return new;
  end if;

  new.status           := old.status;
  new.verified         := old.verified;
  new.verified_at      := old.verified_at;
  new.suspended_at     := old.suspended_at;
  new.featured         := old.featured;
  new.is_demo          := old.is_demo;
  new.rating           := old.rating;
  new.reviews_count    := old.reviews_count;
  new.kyc_reviewed_at  := old.kyc_reviewed_at;
  new.kyc_reviewed_by  := old.kyc_reviewed_by;
  new.moderation_notes := old.moderation_notes;
  new.max_images       := old.max_images;
  new.owner_user_id    := old.owner_user_id;
  if not (v_kyc_submit and new.kyc_status = 'submitted') then
    new.kyc_status           := old.kyc_status;
    new.kyc_submitted_at     := old.kyc_submitted_at;
    new.kyc_rejection_reason := old.kyc_rejection_reason;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_hosts_moderation on public.hosts;
create trigger guard_hosts_moderation
  before insert or update on public.hosts
  for each row execute function public.guard_hosts_moderation();

create or replace function public.submit_kyc(p_host_id text)
returns public.hosts
language plpgsql
security definer
set search_path = public
as $$
declare h public.hosts;
begin
  select * into h from public.hosts where id = p_host_id;
  if not found then raise exception 'host non trovato'; end if;
  if h.owner_user_id is null or h.owner_user_id is distinct from auth.uid() then
    raise exception 'forbidden';
  end if;
  -- Una verifica già approvata non torna indietro.
  if h.kyc_status = 'approved' then return h; end if;

  -- Validazioni minime: dati società + sede + assicurazione (niente documenti)
  if h.legal_name is null or h.vat_number is null or h.ateco_code is null
     or h.legal_address is null or h.legal_city is null or h.legal_zip is null
     or not coalesce(h.insurance_declared, false)
  then
    raise exception 'dati incompleti: completa tutti i campi obbligatori';
  end if;

  perform set_config('moviq.kyc_submit', p_host_id, true);
  update public.hosts
     set kyc_status = 'submitted',
         kyc_submitted_at = now(),
         kyc_rejection_reason = null
   where id = p_host_id
   returning * into h;
  perform set_config('moviq.kyc_submit', '', true);
  return h;
end;
$$;
revoke all on function public.submit_kyc(text) from public, anon;
grant execute on function public.submit_kyc(text) to authenticated;

-- 5) Un profilo non può nascere amministratore (il guard esistente copre solo gli UPDATE).
drop policy if exists "profiles owner write" on public.profiles;
create policy "profiles owner write" on public.profiles
  for insert with check (auth.uid() = id and is_admin is not true);

-- 6) Visite auto: solo tramite log_car_view(), non con inserimenti liberi che falsano le statistiche.
drop policy if exists "car_views public insert" on public.car_views;

-- 7) Difesa in profondità: chi non ha fatto login non scrive su nessuna tabella
--    (lead, visite e ricerche passano da funzioni dedicate).
revoke insert, update, delete, truncate on all tables in schema public from anon;
alter default privileges in schema public revoke insert, update, delete, truncate on tables from anon;

commit;
