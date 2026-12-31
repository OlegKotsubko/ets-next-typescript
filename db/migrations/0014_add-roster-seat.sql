ALTER TABLE "team_players" ADD COLUMN "seat" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
-- Existing rosters keep the order their players were added in.
UPDATE "team_players" SET "seat" = "ordered"."seat"
FROM (SELECT "id", row_number() OVER (PARTITION BY "team_id" ORDER BY "id") AS "seat" FROM "team_players") AS "ordered"
WHERE "team_players"."id" = "ordered"."id";
