-- Self by Step: database schema

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Display name shown in the app (step 9). Optional: NULL until the user sets it on the Profile page.
ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT;

-- kind: 'do'    = a habit to perform (e.g. gym)
--       'avoid' = a habit to refrain from (e.g. no sweets)
-- unit/target_value are optional, for numeric habits (e.g. water in ml, coffee in cups).
--   'do'    + target_value = daily minimum (success when value >= target)
--   'avoid' + target_value = daily limit   (success when value <= target)
-- days_per_week: how many successful days per week the user aims for
--   (7 = every day, 4 = e.g. gym 4 times a week on any days).
CREATE TABLE IF NOT EXISTS habits (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('do', 'avoid')),
  unit          TEXT,
  target_value  NUMERIC,
  days_per_week SMALLINT NOT NULL DEFAULT 7 CHECK (days_per_week BETWEEN 1 AND 7),
  archived      BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Adds the column to a database created before step 3 (CREATE TABLE IF NOT EXISTS skips existing tables).
ALTER TABLE habits ADD COLUMN IF NOT EXISTS days_per_week SMALLINT NOT NULL DEFAULT 7
  CHECK (days_per_week BETWEEN 1 AND 7);

-- When the habit was archived (step 7): an archived habit's statistics end on that day.
-- NULL for active habits and for habits archived before this column existed.
ALTER TABLE habits ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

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

-- Step 10a: a log can also say that the habit was NOT done or was skipped.
--   completed = true                     -> done
--   completed = false, skipped = false   -> not done (the user confirms it, so the day is not "forgotten")
--   completed = false, skipped = true    -> skipped: a planned rest day of a weekly habit
--                                           (at most 7 - days_per_week per week, checked by the API)
-- A skipped day is not a success, but it is left out of the day summary (History dots, "3 z 5").
ALTER TABLE habit_logs ADD COLUMN IF NOT EXISTS skipped BOOLEAN NOT NULL DEFAULT false;
-- Dropped and added again, so the file can be run many times (ADD CONSTRAINT has no IF NOT EXISTS).
ALTER TABLE habit_logs DROP CONSTRAINT IF EXISTS habit_logs_skipped_not_completed;
ALTER TABLE habit_logs ADD CONSTRAINT habit_logs_skipped_not_completed CHECK (NOT (skipped AND completed));

-- Step 10b: money jar. penalty_amount = whole zł the user puts into a real jar for every failed
-- day (NULL = no penalty). Like the other rules of a habit it cannot change once the habit has logs.
-- Penalties are calculated from the logs (lib/streaks.js penalties()); only deposits are stored.
ALTER TABLE habits ADD COLUMN IF NOT EXISTS penalty_amount INTEGER CHECK (penalty_amount BETWEEN 1 AND 10000);

-- Step 10: the look of a habit, chosen by the user (NULL = none). icon = an emoji, color = a palette key
-- (e.g. 'blue'). Both come from fixed lists checked in routes/habits.js; they never affect streaks or stats.
ALTER TABLE habits ADD COLUMN IF NOT EXISTS icon TEXT;
ALTER TABLE habits ADD COLUMN IF NOT EXISTS color TEXT;

-- Whether the money jar balance is hidden (blurred jar on the Today screen). An account setting, changed only
-- on the Profile page, so it is the same on every device and cannot be revealed by an accidental tap.
ALTER TABLE users ADD COLUMN IF NOT EXISTS jar_hidden BOOLEAN NOT NULL DEFAULT false;

-- Whether the user closed the hint about the money jar on the Today screen ("×"). An account setting,
-- so the hint does not come back on another device.
ALTER TABLE users ADD COLUMN IF NOT EXISTS jar_hint_hidden BOOLEAN NOT NULL DEFAULT false;

-- Money the user confirmed putting into the real jar ("Wrzuciłem").
CREATE TABLE IF NOT EXISTS jar_deposits (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount     INTEGER NOT NULL CHECK (amount BETWEEN 1 AND 100000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_jar_deposits_user ON jar_deposits(user_id);
CREATE INDEX IF NOT EXISTS idx_habits_user ON habits(user_id);
CREATE INDEX IF NOT EXISTS idx_logs_habit_date ON habit_logs(habit_id, log_date);
