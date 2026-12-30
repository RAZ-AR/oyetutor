-- Вопрос 5 на 14-й день — новая ситуация: в уроке их четыре.
-- Сколько детей дошло до каждого шага, по урокам. Выполнить в Neon → SQL Editor.
with steps as (
  select l.id as lesson, u.id as user_id,
    exists (select 1 from events e where e.user_id = u.id and e.name = 'story' and e.lesson = l.id) as story,
    exists (select 1 from events e where e.user_id = u.id and e.name = 'teach' and e.lesson = l.id) as teach,
    r.*
  from users u cross join (values ('day'), ('fireflies'), ('hedgehog')) l (id)
  left join lateral (select notes <> '{}' as explained, checks ? 'mix' as corrected, tried_at is not null as exam, passed_at is not null as passed,
    checks -> 'd3' as d3, checks -> 'd14' as d14 from lessons where user_id = u.id and lesson = l.id) r on true
  where u.consent_at is not null)
select lesson,
  count(*) as "согласились", count(*) filter (where story) as "открыли историю", count(*) filter (where teach) as "начали объяснять",
  count(*) filter (where explained) as "что-то объяснили", count(*) filter (where corrected) as "поправили питомца",
  count(*) filter (where exam) as "пришли на экзамен", count(*) filter (where passed) as "сдали",
  count(d3) as "вернулись через 3 дня", count(d14) as "вернулись через 14 дней",
  count(*) filter (where jsonb_path_exists(d14 - '5', '$.* ? (@.ok == true && !exists(@.hint))')) as "через 14 дней что-то вспомнили сами",
  count(*) filter (where d14 @> '{"5": {"ok": true}}' and not d14 -> '5' ? 'hint') as "сами разобрались в новой ситуации"
from steps group by lesson;

-- Первый вход, шаг за шагом, и сколько минут прошло от выбора питомца до первого ответа. Выполнять отдельно.
with first as (
  select u.id, u.consent_at, min(e.created_at) filter (where e.name = 'choose') as choose, min(e.created_at) filter (where e.name = 'meet') as meet,
    min(e.created_at) filter (where e.name = 'guess') as guess, min(e.created_at) filter (where e.name = 'reply') as reply,
    min(e.created_at) filter (where e.name = 'story') as story, min(e.created_at) filter (where e.name = 'teach') as teach
  from users u left join events e on e.user_id = u.id where u.consent_at is not null group by u.id)
select count(*) as "согласились", count(choose) as "увидели питомцев", count(meet) as "выбрали питомца", count(guess) as "услышали ошибку", count(reply) as "ответили питомцу",
  count(story) as "открыли историю", count(teach) as "начали объяснять",
  round((percentile_cont(0.5) within group (order by extract(epoch from reply - choose)) / 60)::numeric, 1) as "минут до первого ответа, медиана"
from first where choose is not null;

-- Сколько ребёнок ждёт питомца, секунды: медиана и худшие 10 %. Выполнять отдельно.
select date_trunc('day', created_at)::date as "день", count(*) as "реплик",
  round((percentile_cont(0.5) within group (order by ms) / 1000)::numeric, 1) as "обычно", round((percentile_cont(0.9) within group (order by ms) / 1000)::numeric, 1) as "долго"
from events where name = 'reply' and ms is not null group by 1 order by 1 desc;
