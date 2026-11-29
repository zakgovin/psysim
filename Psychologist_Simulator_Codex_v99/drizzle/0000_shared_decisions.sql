CREATE TABLE excluded_runs (
  run TEXT PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE meeting_reports (
  run TEXT NOT NULL,
  version TEXT NOT NULL,
  meeting TEXT NOT NULL,
  decisions TEXT NOT NULL,
  ending TEXT,
  PRIMARY KEY (run, version, meeting)
);
--> statement-breakpoint
CREATE TABLE comparison_votes (
  run TEXT NOT NULL,
  version TEXT NOT NULL,
  node TEXT NOT NULL,
  option TEXT NOT NULL,
  chosen INTEGER NOT NULL,
  PRIMARY KEY (run, version, node, option)
);
--> statement-breakpoint
CREATE INDEX comparison_sample ON comparison_votes(version, node, option, run, chosen);
