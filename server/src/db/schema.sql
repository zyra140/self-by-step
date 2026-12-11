-- Self by Step: database schema

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- kind: 'do'    = a habit to perform (e.g. gym)
--       'avoid' = a habit to refrain from (e.g. no sweets)
-- unit/target_value are optional, for numeric habits added later (e.g. water, sleep).
CREATE TABLE IF NOT EXISTS habits (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('do', 'avoid')),
  unit         TEXT,
  target_value NUMERIC,
  archived     BOOLEAN NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per habit per day. For 'do' habits completed = did it;
-- for 'avoid' habits completed = stayed away from it.
CREATE TABLE IF NOT EXISTS habit_logs (
  id         SERIAL PRIMARY KEY,
  habit_id   INTEGER NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  log_date   DATE NOT NULL,
  completed  BOOLEAN NOT NULL DEFAULT true,
  value      NUMERIC,
  UNIQUE (habit_id, log_date)
);

CREATE INDEX IF NOT EXISTS idx_habits_user ON habits(user_id);
CREATE INDEX IF NOT EXISTS idx_logs_habit_date ON habit_logs(habit_id, log_date);
