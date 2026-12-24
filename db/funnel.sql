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
