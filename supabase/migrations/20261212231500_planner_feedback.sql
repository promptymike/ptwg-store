create table public.planner_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id),
  rating smallint not null check (rating between 1 and 3),
  comment text check (char_length(comment) <= 500),
  survey_version smallint not null check (survey_version > 0),
  created_at timestamptz not null default now(),
  unique (user_id, product_id, survey_version)
);

create index planner_feedback_product_idx on public.planner_feedback (product_id);
alter table public.planner_feedback enable row level security;
revoke all on public.planner_feedback from public, anon, authenticated, service_role;
grant select on public.planner_feedback to service_role;
grant insert (user_id, product_id, rating, comment, survey_version)
  on public.planner_feedback to service_role;
