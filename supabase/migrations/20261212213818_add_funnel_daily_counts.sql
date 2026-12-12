create table public.funnel_daily_counts (
  day date not null,
  utm_campaign text not null check (utm_campaign = '(none)' or utm_campaign ~ '^[A-Za-z0-9_-]{1,64}$'),
  utm_content text not null check (utm_content = '(none)' or utm_content ~ '^[A-Za-z0-9_-]{1,64}$'),
  event_name text not null check (event_name in ('lp_view', 'mini_demo_85', 'full_demo_open', 'buy_click')),
  count integer not null default 0,
  primary key (day, utm_campaign, utm_content, event_name)
);

alter table public.funnel_daily_counts enable row level security;
revoke all on public.funnel_daily_counts from public, anon, authenticated;
grant select, insert, update on public.funnel_daily_counts to service_role;

create function public.increment_funnel_count(
  p_event_name text, p_utm_campaign text, p_utm_content text
) returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.funnel_daily_counts (day, utm_campaign, utm_content, event_name, count)
  values ((statement_timestamp() at time zone 'Europe/Warsaw')::date,
          p_utm_campaign, p_utm_content, p_event_name, 1)
  on conflict (day, utm_campaign, utm_content, event_name)
  do update set count = funnel_daily_counts.count + 1;
$$;

revoke all on function public.increment_funnel_count(text, text, text) from public, anon, authenticated;
grant execute on function public.increment_funnel_count(text, text, text) to service_role;
