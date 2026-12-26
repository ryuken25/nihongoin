ALTER TABLE mock_sessions
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS mock_sessions_user_idx ON mock_sessions(user_id);

ALTER TABLE saved_questions
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS change_id text NOT NULL DEFAULT '';
