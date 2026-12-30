-- Orari di ritiro/riconsegna nelle prenotazioni.
-- Prima create_booking non li riceveva: il noleggiatore vedeva sempre 10:00 / 18:00.
-- Eseguire una volta nel SQL Editor, dopo fix-deposit-per-car.sql. Compatibile col
-- frontend precedente (i nuovi parametri sono opzionali).
begin;

-- La vecchia firma va rimossa: con entrambe presenti la chiamata sarebbe ambigua.
drop function if exists public.create_booking(text, date, date, text);

create or replace function public.create_booking(
  p_car_id    text,
  p_date_from date,
  p_date_to   date,
  p_message   text default null,
  p_time_from text default null,
  p_time_to   text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid        uuid := auth.uid();
  v_car        public.cars;
  v_host_owner uuid;
  v_days       int;
  v_subtotal   int;
  v_deposit    int;   -- cauzione del veicolo (fallback 200)
  v_total      int;
  b            public.bookings;
begin
  if v_uid is null then
    raise exception 'Devi essere autenticato per prenotare.' using errcode = '42501';
  end if;

  -- Validazione date
  if p_date_from is null or p_date_to is null then
    raise exception 'Date mancanti.';
  end if;
  if p_date_to <= p_date_from then
    raise exception 'La data di riconsegna deve essere successiva al ritiro.';
  end if;
  if p_date_from < current_date then
    raise exception 'Non puoi prenotare in una data passata.';
  end if;

  if coalesce(p_time_from, '10:00') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
     or coalesce(p_time_to, '18:00') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    raise exception 'Orario non valido.';
  end if;

  -- Carica l'auto (server-side) e l'owner dell'host
  select * into v_car from public.cars where id = p_car_id;
  if not found then
    raise exception 'Auto non trovata.';
  end if;
  if v_car.status is distinct from 'active' then
    raise exception 'Questa auto non è prenotabile.';
  end if;

  select h.owner_user_id into v_host_owner
    from public.hosts h where h.id = v_car.host_id;

  -- L8: niente prenotazione della propria auto
  if v_host_owner is not null and v_host_owner = v_uid then
    raise exception 'Non puoi prenotare un veicolo di cui sei il noleggiatore.';
  end if;

  -- Ricalcolo importi server-side
  v_deposit  := coalesce(v_car.deposit, 200);
  v_days     := (p_date_to - p_date_from);
  if v_days < 1 then v_days := 1; end if;
  v_subtotal := v_car.price_per_day * v_days;
  v_total    := v_subtotal + v_deposit;

  insert into public.bookings (
    user_id, car_id, host_id, date_from, date_to,
    days, price_per_day, subtotal, deposit, total,
    message, status, time_from, time_to
  ) values (
    v_uid, v_car.id, v_car.host_id, p_date_from, p_date_to,
    v_days, v_car.price_per_day, v_subtotal, v_deposit, v_total,
    nullif(left(coalesce(p_message, ''), 2000), ''), 'requested',
    coalesce(p_time_from, '10:00'), coalesce(p_time_to, '18:00')
  )
  returning * into b;

  return b;
end;
$$;

revoke all on function public.create_booking(text, date, date, text, text, text) from public, anon;
grant execute on function public.create_booking(text, date, date, text, text, text) to authenticated;

commit;

-- Aggiorna subito la cache dell'API.
notify pgrst, 'reload schema';
