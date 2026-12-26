CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY,
  email text UNIQUE,
  email_verified boolean NOT NULL DEFAULT false,
  google_sub text UNIQUE,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  CHECK (email IS NOT NULL OR google_sub IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS auth_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_sessions_user_idx ON auth_sessions(user_id);

CREATE TABLE IF NOT EXISTS email_login_codes (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  email text NOT NULL,
  code_hmac text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS email_login_codes_email_idx ON email_login_codes(email, created_at DESC);

CREATE TABLE IF NOT EXISTS mock_sessions (
  id text PRIMARY KEY,
  owner_id text NOT NULL,
  exam text NOT NULL,
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS mock_sessions_owner_idx ON mock_sessions(owner_id);

CREATE TABLE IF NOT EXISTS question_reports (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  question_id text NOT NULL,
  created_at timestamptz NOT NULL,
  ip_hash text NOT NULL
);
CREATE INDEX IF NOT EXISTS question_reports_user_idx ON question_reports(user_id);

CREATE TABLE IF NOT EXISTS practice_attempts (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id text NOT NULL,
  session_id text NOT NULL,
  question_id text NOT NULL,
  choice_index integer NOT NULL,
  correct boolean NOT NULL,
  answered_at timestamptz NOT NULL,
  local_date date NOT NULL,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX IF NOT EXISTS practice_attempts_question_idx ON practice_attempts(user_id, question_id, answered_at);

CREATE TABLE IF NOT EXISTS practice_sessions (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id text NOT NULL,
  exam text NOT NULL,
  total integer NOT NULL,
  correct integer NOT NULL,
  completed_at timestamptz NOT NULL,
  first_practice boolean NOT NULL,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE IF NOT EXISTS saved_questions (
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id text NOT NULL,
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket text NOT NULL,
  key_hash text NOT NULL,
  window_started_at timestamptz NOT NULL,
  count integer NOT NULL,
  PRIMARY KEY (bucket, key_hash, window_started_at)
);
