-- Default categories (from the original app) so a fresh production database is usable.
INSERT INTO "Category" ("id", "slug", "name", "description", "position") VALUES
  (gen_random_uuid(), 'technology', 'Technology', 'Software, hardware and the internet', 0),
  (gen_random_uuid(), 'science', 'Science', 'Physics, biology, space and research', 1),
  (gen_random_uuid(), 'health', 'Health', 'Fitness, nutrition and wellbeing', 2),
  (gen_random_uuid(), 'education', 'Education', 'Learning, teaching and careers', 3),
  (gen_random_uuid(), 'entertainment', 'Entertainment', 'Film, music, games and books', 4),
  (gen_random_uuid(), 'investing', 'Investing', 'Personal finance and markets', 5),
  (gen_random_uuid(), 'others', 'Others', 'Everything else', 6)
ON CONFLICT ("slug") DO NOTHING;
