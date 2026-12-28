CREATE TABLE IF NOT EXISTS lesson_stamps (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id text NOT NULL,
  stamp_id text NOT NULL,
  earned_at timestamptz NOT NULL,
  PRIMARY KEY (user_id, lesson_id)
);
