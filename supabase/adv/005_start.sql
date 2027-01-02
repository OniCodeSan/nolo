alter function adv.record_paid(uuid,int,text,bigint) rename to record_fixed_period;
create function adv.record_paid(cid uuid,rev int,payment text,amount bigint)
returns uuid language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(payment,0));
 if not exists(select from adv.orders where payment_key=payment) then
  update adv.campaigns c set starts=(now() at time zone 'Europe/Rome')::date
   from adv.wizard w where w.id=c.id and c.id=cid and c.status='approved' and c.revision=rev
    and w.payload#>>'{schedule,startMode}'='asap';
 end if;
 return adv.record_fixed_period(cid,rev,payment,amount);
end $$;
revoke all on function adv.record_paid(uuid,int,text,bigint) from public,anon,authenticated;
