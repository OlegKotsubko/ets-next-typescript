-- The general Scoreboard overlay is now Hud: re-point placed overlays at the
-- new registry key. A widget name the operator changed is kept as it is.
UPDATE "rundown_overlays" SET "model" = 'general-hud', "template" = 'Hud' WHERE "model" = 'general-scoreboard';--> statement-breakpoint
UPDATE "rundown_overlays" SET "widget_name" = 'Hud' WHERE "model" = 'general-hud' AND "widget_name" = 'Scoreboard';
