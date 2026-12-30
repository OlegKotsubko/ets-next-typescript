-- The opening timer's "label" field is now "text": keep what operators typed.
UPDATE "rundown_overlays"
SET "data" = jsonb_set("data" #- '{widget,label}', '{widget,text}', "data" #> '{widget,label}')
WHERE "model" = 'general-opening-timer'
  AND "data" -> 'widget' ? 'label'
  AND NOT "data" -> 'widget' ? 'text';
