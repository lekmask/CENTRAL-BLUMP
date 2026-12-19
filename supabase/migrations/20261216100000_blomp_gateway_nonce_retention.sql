-- Bounded retention primitive for expired BLOMP gateway nonce claims.
-- Deliberately not scheduled: activation requires an OWNER-approved scheduler review.
create or replace function public.purge_expired_blomp_gateway_nonces(
  p_batch_size integer default 500
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer := 0;
begin
  if p_batch_size is null or p_batch_size < 1 or p_batch_size > 5000 then
    raise exception 'invalid_gateway_nonce_purge_batch'
      using errcode = '22023';
  end if;

  with expired as (
    select ctid
    from gateway_private.blomp_gateway_nonce_claims
    where expires_at <= pg_catalog.clock_timestamp()
    order by expires_at, created_at
    limit p_batch_size
    for update skip locked
  )
  delete from gateway_private.blomp_gateway_nonce_claims as claims
  using expired
  where claims.ctid = expired.ctid;

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.purge_expired_blomp_gateway_nonces(integer)
  from public, anon, authenticated;
grant execute on function public.purge_expired_blomp_gateway_nonces(integer)
  to service_role;

comment on function public.purge_expired_blomp_gateway_nonces(integer)
  is 'Deletes a bounded batch of expired gateway nonce digests. Service-role only; intentionally unscheduled until OWNER approval.';
