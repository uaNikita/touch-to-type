-- two passages that said something untrue, corrected in place. the seed only writes into an
-- empty table, and `--replace` would cost every past session the text it was typed on, so a
-- database that already has the catalogue gets the new wording here instead — the ids stay.
--
-- sharks are some tens of millions of years older than trees, not a hundred; and Baikal's
-- fifth is of the fresh water on the surface, since the ground holds far more than all the
-- lakes. a database seeded after this already has the corrected wording and nothing matches
UPDATE "texts" SET "content" = 'Sharks are older than trees. They had been swimming for tens of millions of years before the first thing any of us would call a tree stood up on land.'
WHERE "content" = 'Sharks are older than trees. They had been swimming for a hundred million years before the first thing any of us would call a tree stood up on land.';
--> statement-breakpoint
UPDATE "texts" SET "content" = 'Акулы старше деревьев. Они плавали уже десятки миллионов лет, когда на суше встало первое растение, которое мы согласились бы назвать деревом.'
WHERE "content" = 'Акулы старше деревьев. Они плавали уже сотню миллионов лет, когда на суше встало первое растение, которое мы согласились бы назвать деревом.';
--> statement-breakpoint
UPDATE "texts" SET "content" = 'Lake Baikal holds a fifth of all the unfrozen fresh water on the surface of the earth, and it is deep enough to swallow the tallest building anybody has ever managed to build.'
WHERE "content" = 'Lake Baikal holds a fifth of all the unfrozen fresh water on earth, and it is deep enough to swallow the tallest building anybody has ever managed to build.';
--> statement-breakpoint
UPDATE "texts" SET "content" = 'Байкал держит пятую часть всей незамерзшей пресной воды на поверхности земли, и он достаточно глубок, чтобы спрятать в себе самое высокое здание, какое сумели построить люди.'
WHERE "content" = 'Байкал держит пятую часть всей незамерзшей пресной воды на земле, и он достаточно глубок, чтобы спрятать в себе самое высокое здание, какое сумели построить люди.';
