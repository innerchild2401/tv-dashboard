-- 2027 family resolutions for the Acasă TV board.
-- RLS enabled with no policies; only the service role (server routes) can access.

create table public.resolutions (
  id uuid primary key default gen_random_uuid(),
  person_id text not null,
  category text not null,
  slot smallint not null,
  text text not null,
  emoji text,
  progress smallint not null default 0,
  source public.source_kind not null,
  locked boolean not null default false,
  external_id text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resolutions_person check (person_id in ('alex', 'andreea', 'zian')),
  constraint resolutions_category check (category in ('personal', 'profesional', 'familial')),
  constraint resolutions_slot check (slot between 1 and 5),
  constraint resolutions_text_len check (char_length(text) between 1 and 26),
  constraint resolutions_emoji_len check (emoji is null or char_length(emoji) between 1 and 16),
  constraint resolutions_progress check (progress between 0 and 100),
  constraint resolutions_external_id_key unique (external_id)
);

create unique index resolutions_live_slot_idx
  on public.resolutions (person_id, category, slot)
  where deleted_at is null;

create index resolutions_person_idx
  on public.resolutions (person_id, category, slot)
  where deleted_at is null;

create trigger resolutions_set_updated_at
before update on public.resolutions
for each row execute function public.set_updated_at();

alter table public.resolutions enable row level security;
revoke all on table public.resolutions from anon, authenticated;

-- Ensure Andreea and Zian exist beside Alex in household config.
update public.config
set
  people = (
    select coalesce(jsonb_agg(item order by ord), '[]'::jsonb)
    from (
      select item, ordinality as ord
      from jsonb_array_elements(people) with ordinality as t(item, ordinality)
      union all
      select '{"id":"andreea","name":"Andreea","color":"#FF6BB5"}'::jsonb, 100
      where not exists (
        select 1 from jsonb_array_elements(people) p where p ->> 'id' = 'andreea'
      )
      union all
      select '{"id":"zian","name":"Zian","color":"#3DDC97"}'::jsonb, 101
      where not exists (
        select 1 from jsonb_array_elements(people) p where p ->> 'id' = 'zian'
      )
    ) as merged
  ),
  updated_at = now()
where id = 1;

-- Alex sample resolutions matching the approved mockup. Clear with delete_resolution. Andreea and Zian start empty.
insert into public.resolutions (id, person_id, category, slot, text, emoji, progress, source, locked, external_id)
values
  ('b0000001-2027-4111-8111-000000000001', 'alex', 'personal', 1, 'Citesc 12 cărți', '📚', 10, 'assistant', false, 'res-sample-alex-personal-1'),
  ('b0000002-2027-4111-8111-000000000002', 'alex', 'personal', 2, 'Două alergări săptămânal', '🏃', 5, 'assistant', false, 'res-sample-alex-personal-2'),
  ('b0000003-2027-4111-8111-000000000003', 'alex', 'personal', 3, 'Învăț o abilitate nouă', '🧩', 100, 'assistant', false, 'res-sample-alex-personal-3'),
  ('b0000004-2027-4111-8111-000000000004', 'alex', 'personal', 4, 'Desenez în weekend', '🎨', 0, 'assistant', false, 'res-sample-alex-personal-4'),
  ('b0000005-2027-4111-8111-000000000005', 'alex', 'personal', 5, 'Explorăm locuri noi', '🥾', 15, 'assistant', false, 'res-sample-alex-personal-5'),
  ('b0000006-2027-4111-8111-000000000006', 'alex', 'profesional', 1, 'Notez idei noi', '💡', 20, 'assistant', false, 'res-sample-alex-profesional-1'),
  ('b0000007-2027-4111-8111-000000000007', 'alex', 'profesional', 2, 'Urmez un curs nou', '🎓', 10, 'assistant', false, 'res-sample-alex-profesional-2'),
  ('b0000008-2027-4111-8111-000000000008', 'alex', 'profesional', 3, 'Construiesc un proiect', '🛠️', 5, 'assistant', false, 'res-sample-alex-profesional-3'),
  ('b0000009-2027-4111-8111-000000000009', 'alex', 'profesional', 4, 'Învăț instrumente noi', '💻', 15, 'assistant', false, 'res-sample-alex-profesional-4'),
  ('b0000010-2027-4111-8111-000000000010', 'alex', 'profesional', 5, 'Împărtășesc cunoștințe', '🤝', 0, 'assistant', false, 'res-sample-alex-profesional-5'),
  ('b0000011-2027-4111-8111-000000000011', 'alex', 'familial', 1, 'Seară de jocuri în familie', '🎲', 20, 'assistant', false, 'res-sample-alex-familial-1'),
  ('b0000012-2027-4111-8111-000000000012', 'alex', 'familial', 2, 'Gătim împreună', '🍳', 10, 'assistant', false, 'res-sample-alex-familial-2'),
  ('b0000013-2027-4111-8111-000000000013', 'alex', 'familial', 3, 'Facem picnicuri', '🌳', 0, 'assistant', false, 'res-sample-alex-familial-3'),
  ('b0000014-2027-4111-8111-000000000014', 'alex', 'familial', 4, 'Seri de film împreună', '🎬', 15, 'assistant', false, 'res-sample-alex-familial-4'),
  ('b0000015-2027-4111-8111-000000000015', 'alex', 'familial', 5, 'Creez albumul familiei', '📷', 5, 'assistant', false, 'res-sample-alex-familial-5')
on conflict (external_id) do nothing;
