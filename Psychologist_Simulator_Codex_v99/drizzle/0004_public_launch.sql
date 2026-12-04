-- The migration runner applies the cutover once, in a single transaction.
DELETE FROM comparison_votes;
--> statement-breakpoint
DELETE FROM meeting_reports;
--> statement-breakpoint
DELETE FROM playtest_events;
--> statement-breakpoint
-- Only newly created games get a release-prefixed run ID. Delayed writes from
-- playtest tabs must stay out, including requests handled by an older process.
CREATE TRIGGER skip_prelaunch_meetings BEFORE INSERT ON meeting_reports
WHEN NEW.run NOT GLOB 'release-*'
BEGIN
  SELECT RAISE(IGNORE);
END;
--> statement-breakpoint
CREATE TRIGGER skip_prelaunch_events BEFORE INSERT ON playtest_events
WHEN NEW.run NOT GLOB 'release-*'
BEGIN
  SELECT RAISE(IGNORE);
END;
