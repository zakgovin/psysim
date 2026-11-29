CREATE TABLE playtest_events (
  run TEXT NOT NULL,
  version TEXT NOT NULL,
  kind TEXT NOT NULL,
  target TEXT NOT NULL,
  occurred INTEGER NOT NULL,
  PRIMARY KEY (run, version, kind, target)
);
--> statement-breakpoint
CREATE INDEX playtest_funnel ON playtest_events(version, kind, target, occurred);
--> statement-breakpoint
CREATE TABLE playtest_feedback (
  id TEXT PRIMARY KEY NOT NULL,
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  version TEXT NOT NULL,
  run TEXT,
  completed INTEGER NOT NULL,
  kind TEXT NOT NULL,
  purchase TEXT,
  reason TEXT,
  detail TEXT NOT NULL,
  review TEXT NOT NULL,
  location TEXT,
  context TEXT,
  test_run INTEGER NOT NULL DEFAULT 0
);
