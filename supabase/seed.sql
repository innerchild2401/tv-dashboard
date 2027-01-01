-- Sample household for the Today mockup. Names and plans are fictional.
-- Timestamps are relative to the Bucharest day when the seed runs.
-- Keep the narrative aligned with lib/today/schedule.ts and lib/seed/sample-config.ts.

insert into public.config (id, theme, people, views, profiles, quiet_hours, location, rules)
values (
  1,
  '{"mode":"dark","accent":"teal","fonts":{"body":"Inter","display":"Space Grotesk"}}'::jsonb,
  '[{"id":"alex","name":"Alex","color":"#F5C542"},{"id":"andreea","name":"Andreea","color":"#FF6BB5"},{"id":"zian","name":"Zian","color":"#3DDC97"}]'::jsonb,
  '[
    {"id":"today","enabled":true,"order":1,"dwellSeconds":120,"weight":1},
    {"id":"week","enabled":true,"order":2,"dwellSeconds":120,"weight":1},
    {"id":"momente","enabled":true,"order":3,"dwellSeconds":120,"weight":1},
    {"id":"vision","enabled":true,"order":4,"dwellSeconds":120,"weight":1},
    {"id":"home","enabled":true,"order":5,"dwellSeconds":120,"weight":1}
  ]'::jsonb,
  '[
    {"id":"morning","start":"06:00","end":"10:00","views":[{"id":"today","weight":1,"dwellSeconds":120},{"id":"week","weight":1,"dwellSeconds":120},{"id":"momente","weight":1,"dwellSeconds":120},{"id":"vision","weight":1,"dwellSeconds":120},{"id":"home","weight":1,"dwellSeconds":120}]},
    {"id":"daytime","start":"10:00","end":"18:00","views":[{"id":"today","weight":1,"dwellSeconds":120},{"id":"week","weight":1,"dwellSeconds":120},{"id":"momente","weight":1,"dwellSeconds":120},{"id":"vision","weight":1,"dwellSeconds":120},{"id":"home","weight":1,"dwellSeconds":120}]},
    {"id":"evening","start":"18:00","end":"23:00","views":[{"id":"today","weight":1,"dwellSeconds":120},{"id":"week","weight":1,"dwellSeconds":120},{"id":"momente","weight":1,"dwellSeconds":120},{"id":"vision","weight":1,"dwellSeconds":120},{"id":"home","weight":1,"dwellSeconds":120}]}
  ]'::jsonb,
  '{"start":"23:00","end":"06:00"}'::jsonb,
  '{"name":"Constanța","latitude":44.1598,"longitude":28.6348,"timezone":"Europe/Bucharest"}'::jsonb,
  '{"todayLeadTomorrowHour":20,"skipEmpty":true,"quietHours":true,"interrupts":true,"timeOfDay":false,"eventProximity":true,"priorityBanner":true,"celebrations":true,"weatherAlert":true}'::jsonb
);

insert into public.tasks (id, text, done, assignee_id, due_date, source, locked, external_id)
select
  '11111111-1111-4111-8111-111111111111',
  'Ridică pachetul de la easybox',
  false,
  'alex',
  (bounds.day_start at time zone 'Europe/Bucharest')::date,
  'manual',
  true,
  'task-easybox'
from (
  select (date_trunc('day', now() at time zone 'Europe/Bucharest') at time zone 'Europe/Bucharest') as day_start
) as bounds;

insert into public.events (id, title, starts_at, ends_at, all_day, person_id, source, locked, external_id)
select
  rows.id,
  rows.title,
  bounds.day_start + rows.start_offset,
  bounds.day_start + rows.end_offset,
  false,
  rows.person_id,
  'integration',
  false,
  rows.external_id
from (
  select (date_trunc('day', now() at time zone 'Europe/Bucharest') at time zone 'Europe/Bucharest') as day_start
) as bounds
cross join (
  values
    ('22222222-2222-4222-8222-222222222201'::uuid, 'Mic dejun', interval '7 hours 30 minutes', interval '8 hours 15 minutes', 'alex', 'event-breakfast'),
    ('22222222-2222-4222-8222-222222222202'::uuid, 'Întâlnire la birou', interval '9 hours', interval '10 hours 30 minutes', 'alex', 'event-meeting'),
    ('22222222-2222-4222-8222-222222222203'::uuid, 'Prânz', interval '13 hours', interval '13 hours 45 minutes', null, 'event-lunch'),
    ('22222222-2222-4222-8222-222222222205'::uuid, 'Cină', interval '19 hours', interval '20 hours', null, 'event-dinner'),
    ('22222222-2222-4222-8222-222222222207'::uuid, 'Film', interval '1 day 18 hours 30 minutes', interval '1 day 20 hours', 'alex', 'event-film'),
    ('22222222-2222-4222-8222-222222222209'::uuid, 'Plimbare pe faleză', interval '3 days 9 hours 30 minutes', interval '3 days 11 hours', 'alex', 'event-walk')
) as rows (id, title, start_offset, end_offset, person_id, external_id);

insert into public.priorities (id, text, reason, due_at, task_id, expires_at, source, locked, external_id)
select
  '33333333-3333-4333-8333-333333333301',
  'Ridică pachetul de la easybox',
  'Ajunge azi până la 18:00, iar taskul nu e bifat',
  bounds.day_start + interval '18 hours',
  '11111111-1111-4111-8111-111111111111',
  bounds.day_start + interval '1 day',
  'assistant',
  false,
  'priority-sample'
from (
  select (date_trunc('day', now() at time zone 'Europe/Bucharest') at time zone 'Europe/Bucharest') as day_start
) as bounds;

insert into public.shopping_items (id, text, qty, unit, category, checked, source, locked, external_id)
values
  ('44444444-4444-4444-8444-444444444401', 'Lapte', 2, 'l', 'Lactate', false, 'manual', true, 'shop-milk'),
  ('44444444-4444-4444-8444-444444444402', 'Pâine', 1, 'buc', 'Brutărie', false, 'manual', true, 'shop-bread'),
  ('44444444-4444-4444-8444-444444444403', 'Mere', 1, 'kg', 'Fructe', true, 'manual', true, 'shop-apples');

insert into public.recaps (id, text, highlights, expires_at, source, locked, external_id)
select
  '55555555-5555-4555-8555-555555555501',
  'O zi liniștită: tema e gata, iar seara rămâne cină în familie.',
  '["Tema terminată","Pachetul ajunge azi"]'::jsonb,
  bounds.day_start + interval '2 days',
  'assistant',
  false,
  'recap-sample'
from (
  select (date_trunc('day', now() at time zone 'Europe/Bucharest') at time zone 'Europe/Bucharest') as day_start
) as bounds;

insert into public.cards (
  id, view_id, kind, title, body, color, tilt,
  grid_col, grid_row, grid_col_span, grid_row_span,
  pinned, source, locked, external_id, data
)
values
  (
    '66666666-6666-4666-8666-666666666601',
    'vision',
    'affirmation',
    'Efeseni 5:22',
    'Supuneți-vă unii altora în frica lui Hristos.',
    'sand',
    2,
    0, 0, 2, 1,
    false,
    'assistant',
    false,
    'card-affirmation-sample',
    '{"text":"Supuneți-vă unii altora în frica lui Hristos."}'::jsonb
  ),
  (
    '66666666-6666-4666-8666-666666666602',
    'vision',
    'word',
    'Cuvântul lunii',
    'Răbdare în fiecare zi',
    'lilac',
    -1,
    2, 0, 1, 1,
    false,
    'assistant',
    false,
    'card-word-sample',
    '{"word":"Răbdare"}'::jsonb
  );

insert into public.ideas (id, text, tags, source, locked, external_id)
values (
  '77777777-7777-4777-8777-777777777701',
  'O seară fără ecrane după cină.',
  array['acasă'],
  'manual',
  true,
  'idea-quiet-evening'
);

insert into public.messages (id, text, author, color, source, locked, external_id)
values (
  '88888888-8888-4888-8888-888888888801',
  'Bine ați venit acasă!',
  'Alex',
  'peach',
  'assistant',
  false,
  'msg-welcome'
);

-- Extra sample rows for the week, month, vision board, site and TikTok screens.
insert into public.events (id, title, starts_at, ends_at, all_day, person_id, source, locked, external_id)
select
  rows.id,
  rows.title,
  bounds.day_start + rows.start_offset,
  bounds.day_start + rows.end_offset,
  false,
  rows.person_id,
  'integration',
  false,
  rows.external_id
from (
  select (date_trunc('day', now() at time zone 'Europe/Bucharest') at time zone 'Europe/Bucharest') as day_start
) as bounds
cross join (
  values
    ('22222222-2222-4222-8222-222222222210'::uuid, 'Sport', interval '-1 days 18 hours', interval '-1 days 19 hours', 'alex', 'event-sport'),
    ('22222222-2222-4222-8222-222222222212'::uuid, 'Aniversare', interval '10 days 19 hours', interval '10 days 22 hours', null, 'event-anniversary')
) as rows (id, title, start_offset, end_offset, person_id, external_id);

insert into public.cards (
  id, view_id, kind, title, body, color, tilt,
  grid_col, grid_row, grid_col_span, grid_row_span,
  pinned, source, locked, external_id, data
)
select
  '66666666-6666-4666-8666-666666666603',
  'vision',
  'countdown',
  'Vacanță',
  'Plecare spre munte',
  'sky',
  1,
  3, 0, 1, 1,
  false,
  'assistant',
  false,
  'card-countdown-sample',
  jsonb_build_object('target', bounds.day_start + interval '21 days 9 hours', 'label', 'Vacanță')
from (
  select (date_trunc('day', now() at time zone 'Europe/Bucharest') at time zone 'Europe/Bucharest') as day_start
) as bounds;

insert into public.cards (
  id, view_id, kind, title, body, color, tilt,
  grid_col, grid_row, grid_col_span, grid_row_span,
  pinned, source, locked, external_id, data
)
values
  (
    '66666666-6666-4666-8666-666666666604',
    'vision',
    'progress',
    'Pachetul',
    'Easybox până diseară',
    'mint',
    -2,
    2, 1, 1, 1,
    false,
    'assistant',
    false,
    'card-progress-sample',
    '{"label":"Pachetul","value":0,"max":1,"style":"ring","evidence":"task:done:11111111-1111-4111-8111-111111111111"}'::jsonb
  ),
  (
    '66666666-6666-4666-8666-666666666605',
    'vision',
    'wins',
    'Bravo, Zian! 🏆',
    'A terminat tema la mate',
    'coral',
    1,
    0, 1, 2, 2,
    false,
    'assistant',
    false,
    'card-wins-sample',
    '{"items":[{"text":"A terminat tema la mate","evidence":"manual:sample"}]}'::jsonb
  ),
  (
    '66666666-6666-4666-8666-666666666606',
    'vision',
    'recap',
    'Rezumat',
    'O zi liniștită: tema e gata, iar seara rămâne cină în familie.',
    'pink',
    -1,
    2, 2, 2, 1,
    false,
    'assistant',
    false,
    'card-recap-sample',
    '{"recapId":"55555555-5555-4555-8555-555555555501"}'::jsonb
  );

insert into public.metrics (key, value, previous, fetched_at, source, external_id)
select
  'site.day.' || to_char(day_local, 'YYYY-MM-DD'),
  80 + mod((29 + offs) * 17, 50),
  null,
  now(),
  'manual',
  'metric-site-day-' || to_char(day_local, 'YYYY-MM-DD')
from (
  select
    offs,
    ((bounds.day_start + make_interval(days => offs)) at time zone 'Europe/Bucharest')::date as day_local
  from (
    select (date_trunc('day', now() at time zone 'Europe/Bucharest') at time zone 'Europe/Bucharest') as day_start
  ) as bounds
  cross join generate_series(-29, 0) as offs
) as days;

insert into public.metrics (key, value, previous, fetched_at, source, external_id)
select
  'tiktok.views.day.' || to_char(day_local, 'YYYY-MM-DD'),
  4200 + mod((6 + offs) * 137, 1800),
  null,
  now(),
  'manual',
  'metric-tiktok-day-' || to_char(day_local, 'YYYY-MM-DD')
from (
  select
    offs,
    ((bounds.day_start + make_interval(days => offs)) at time zone 'Europe/Bucharest')::date as day_local
  from (
    select (date_trunc('day', now() at time zone 'Europe/Bucharest') at time zone 'Europe/Bucharest') as day_start
  ) as bounds
  cross join generate_series(-6, 0) as offs
) as days;

insert into public.metrics (key, value, previous, fetched_at, source, external_id)
values
  ('site.page.acasa', 420, null, now(), 'manual', 'metric-site-page-acasa'),
  ('site.page.jurnal', 180, null, now(), 'manual', 'metric-site-page-jurnal'),
  ('site.page.despre', 96, null, now(), 'manual', 'metric-site-page-despre'),
  ('site.source.direct', 310, null, now(), 'manual', 'metric-site-source-direct'),
  ('site.source.search', 250, null, now(), 'manual', 'metric-site-source-search'),
  ('site.source.social', 136, null, now(), 'manual', 'metric-site-source-social'),
  ('tiktok.followers', 12840, 12710, now(), 'manual', 'metric-tiktok-followers'),
  ('tiktok.likes.7d', 3100, 2740, now(), 'manual', 'metric-tiktok-likes-7d'),
  ('tiktok.video.views', 8200, null, now(), 'manual', 'metric-tiktok-video-views'),
  ('tiktok.video.likes', 640, null, now(), 'manual', 'metric-tiktok-video-likes');

insert into public.metrics (key, value, previous, fetched_at, source, external_id)
select
  'site.visitors.today',
  today_value,
  yesterday_value,
  now(),
  'manual',
  'metric-site-visitors-today'
from (
  select
    sum(value) filter (where key = 'site.day.' || to_char(day_start at time zone 'Europe/Bucharest', 'YYYY-MM-DD')) as today_value,
    sum(value) filter (where key = 'site.day.' || to_char((day_start - interval '1 day') at time zone 'Europe/Bucharest', 'YYYY-MM-DD')) as yesterday_value
  from public.metrics
  cross join (
    select (date_trunc('day', now() at time zone 'Europe/Bucharest') at time zone 'Europe/Bucharest') as day_start
  ) as bounds
  where key like 'site.day.%' and deleted_at is null
) as totals;

insert into public.metrics (key, value, previous, fetched_at, source, external_id)
select 'site.visitors.7d', week_value, previous_week, now(), 'manual', 'metric-site-visitors-7d'
from (
  select
    sum(value) filter (where day_local >= today_local - 6) as week_value,
    sum(value) filter (where day_local < today_local - 6 and day_local >= today_local - 13) as previous_week
  from (
    select
      value,
      to_date(substring(key from 10), 'YYYY-MM-DD') as day_local,
      (now() at time zone 'Europe/Bucharest')::date as today_local
    from public.metrics
    where key like 'site.day.%' and deleted_at is null
  ) as days
) as totals;

insert into public.metrics (key, value, previous, fetched_at, source, external_id)
select 'site.visitors.30d', month_value, round(month_value * 0.94), now(), 'manual', 'metric-site-visitors-30d'
from (
  select sum(value) as month_value from public.metrics where key like 'site.day.%' and deleted_at is null
) as totals;

insert into public.metrics (key, value, previous, fetched_at, source, external_id)
select 'tiktok.views.7d', week_value, round(week_value * 0.88), now(), 'manual', 'metric-tiktok-views-7d'
from (
  select sum(value) as week_value from public.metrics where key like 'tiktok.views.day.%' and deleted_at is null
) as totals;

-- Sample Momente so Cast is not empty. Clear with:
--   delete from public.spotlights where external_id in ('spotlight-vacanta-sample', 'spotlight-deadline-sample');
-- or agent tool delete_spotlight with those externalIds.
insert into public.spotlights (id, title, kind, starts_at, note, pinned, source, locked, external_id)
select
  'a1111111-1111-4111-8111-111111111111',
  'Vacanță la munte',
  'trip',
  bounds.day_start + interval '12 days' + interval '8 hours',
  'Plecare dimineața',
  true,
  'assistant',
  false,
  'spotlight-vacanta-sample'
from (
  select (date_trunc('day', now() at time zone 'Europe/Bucharest') at time zone 'Europe/Bucharest') as day_start
) as bounds;

insert into public.spotlights (id, title, kind, starts_at, note, pinned, source, locked, external_id)
select
  'a2222222-2222-4222-8222-222222222222',
  'Deadline proiect',
  'deadline',
  bounds.day_start + interval '3 days' + interval '18 hours',
  null,
  false,
  'assistant',
  false,
  'spotlight-deadline-sample'
from (
  select (date_trunc('day', now() at time zone 'Europe/Bucharest') at time zone 'Europe/Bucharest') as day_start
) as bounds;


-- Sample resolutions matching the approved mockups. Clear with delete_resolution.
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
