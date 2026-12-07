-- DeliveryChannel and DeliveryStatus were never used by a table or API.
-- RESTRICT keeps this migration safe if an external schema change depends on them.
DROP TYPE IF EXISTS "DeliveryChannel";
DROP TYPE IF EXISTS "DeliveryStatus";
