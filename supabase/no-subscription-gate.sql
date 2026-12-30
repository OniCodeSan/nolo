-- Piattaforma gratuita: pubblicare e gestire le auto non richiede più un abbonamento attivo.
-- Resta obbligatoria la verifica approvata (KYC). Idempotente.
begin;

drop policy if exists "cars host insert" on public.cars;
create policy "cars host insert" on public.cars
  for insert to authenticated
  with check (exists (
    select 1 from public.hosts h
     where h.id = cars.host_id
       and h.owner_user_id = auth.uid()
       and host_kyc_approved(h.id)
  ));

drop policy if exists "cars host update" on public.cars;
create policy "cars host update" on public.cars
  for update to authenticated
  using (exists (
    select 1 from public.hosts h
     where h.id = cars.host_id
       and h.owner_user_id = auth.uid()
       and host_kyc_approved(h.id)
  ));

drop policy if exists "cars host delete" on public.cars;
create policy "cars host delete" on public.cars
  for delete to authenticated
  using (exists (
    select 1 from public.hosts h
     where h.id = cars.host_id
       and h.owner_user_id = auth.uid()
       and host_kyc_approved(h.id)
  ));

commit;
