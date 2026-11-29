INSERT OR IGNORE INTO comparison_votes(run, version, node, option, chosen)
SELECT r.run, r.version, json_extract(d.value, '$.node'), o.value,
       o.value = json_extract(d.value, '$.choice')
FROM meeting_reports AS r, json_each(r.decisions) AS d,
     json_each(d.value, '$.options') AS o
WHERE (r.meeting = 'M2' AND json_extract(d.value, '$.node') = 'M2-06'
    OR r.meeting = 'M3' AND json_extract(d.value, '$.node') = 'M3-05')
  AND NOT EXISTS (SELECT 1 FROM excluded_runs AS x WHERE x.run = r.run);
