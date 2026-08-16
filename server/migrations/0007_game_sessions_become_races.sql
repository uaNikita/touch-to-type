-- written by hand (`drizzle-kit generate --custom`): no schema diff produces it, because
-- `mode` is a text column and its values are the client's vocabulary rather than the table's.
--
-- the flying-words game is deleted and Race — which the header had been pointing at it under
-- all along — is the section now. the sessions typed in the game are still somebody's typing;
-- left as they are they would be filed under a mode no page offers, and so invisible behind
-- the statistic page's filter, which only knows the three modes that exist. same reasoning as
-- 0003 (`text` → `practice`) and 0004 (`syllable` → `learn`).
UPDATE "typing_sessions" SET "mode" = 'race' WHERE "mode" = 'game';
