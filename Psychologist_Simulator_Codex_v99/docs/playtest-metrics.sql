-- Прохождения, начатые после включения сбора событий, отдельно по версии.
-- Считаем прохождения на устройстве. Сброс всей игры начинает новое прохождение.
WITH starts AS (
  SELECT run, version FROM playtest_events WHERE kind='game' AND target='started'
), stages AS (
  SELECT '01. Создал персонажа' AS stage, run, version FROM starts
  UNION ALL SELECT '02. Завершил знакомство с кабинетом', run, version FROM playtest_events WHERE kind='game' AND target='tutorial_done'
  UNION ALL SELECT '03. Выбрал направление беседы с Мариной', run, version FROM playtest_events WHERE kind='game' AND target='first_choice'
  UNION ALL SELECT '04. Завершил первую встречу', run, version FROM meeting_reports WHERE meeting='M1'
  UNION ALL SELECT '05. Завершил первый круг встреч', run, version FROM meeting_reports WHERE meeting='V1'
  UNION ALL SELECT '06. Завершил второй круг встреч', run, version FROM meeting_reports WHERE meeting='V2'
  UNION ALL SELECT '07. Завершил все встречи', run, version FROM meeting_reports WHERE meeting='V3'
)
SELECT stage, version, COUNT(*) AS runs FROM stages JOIN starts USING(run,version)
GROUP BY version,stage ORDER BY version,stage;

-- Сцены, на которых остановились минимум неделю назад. Время события ставит устройство.
-- Обновление отчёта учитывает тех, кто продолжил. Завершённые встречи пропускаются.
WITH visits AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY run,version ORDER BY occurred DESC,rowid DESC) AS last_scene
  FROM playtest_events WHERE kind='scene'
), activity AS (
  SELECT run,version,MAX(occurred) AS last_activity FROM playtest_events GROUP BY run,version
)
SELECT v.version,v.target AS scene,COUNT(*) AS runs
FROM visits v JOIN activity a USING(run,version)
WHERE v.last_scene=1 AND a.last_activity < unixepoch('now','-7 days')
AND NOT EXISTS (SELECT 1 FROM meeting_reports m WHERE m.run=v.run AND m.version=v.version AND m.meeting=substr(v.target,1,2))
GROUP BY v.version,v.target ORDER BY runs DESC;

-- Сопоставляем число прохождений с замечанием и число дошедших до той же сцены.
WITH reach AS (
  SELECT version,target,COUNT(*) AS reached FROM playtest_events WHERE kind='scene' GROUP BY version,target
), issues AS (
  SELECT f.version,e.target,COUNT(DISTINCT f.run) AS reported FROM playtest_feedback f
  JOIN playtest_events e ON e.run=f.run AND e.version=f.version AND e.kind='scene'
  AND e.target=json_extract(f.context,'$[#-1].node')
  WHERE f.kind='issue' AND f.test_run=0 GROUP BY f.version,e.target
)
SELECT i.version,i.target AS scene,reported,reached FROM issues i JOIN reach r USING(version,target)
ORDER BY reported DESC,reached DESC;

-- Готовность купить. Для одного прохождения берём последний ответ на этот вопрос.
-- Отзывы без привязки к прохождению считаются отдельными анкетами.
WITH ranked AS (
  SELECT *,ROW_NUMBER() OVER (PARTITION BY version,COALESCE(run,id) ORDER BY created DESC,rowid DESC) AS recent
  FROM playtest_feedback WHERE kind='survey' AND test_run=0 AND purchase IS NOT NULL
), counts AS (
  SELECT version,purchase,COUNT(*) AS answers FROM ranked WHERE recent=1 GROUP BY version,purchase
)
SELECT version,purchase,answers,ROUND(100.0*answers/SUM(answers) OVER (PARTITION BY version),1) AS pct_of_respondents
FROM counts ORDER BY version,purchase;

-- Свободные отзывы и замечания доступны владельцу проекта.
SELECT kind,player_name,stage,location,reason,purchase,detail,review,final_results,context,completed,test_run
FROM playtest_feedback ORDER BY created DESC,rowid DESC;
