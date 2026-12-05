/*
# Training Record - Create 4 tables (users, training_records, meal_photos, coach_athletes)

1. New Tables
- `users`: user profiles linked to Supabase Auth (user_id = auth.users.id)
- `training_records`: daily practice / condition records (one per user per date)
- `meal_photos`: meal photos attached to a training record
- `coach_athletes`: coach-athlete links

2. Columns
- users: user_id (uuid PK, = auth.users.id), name, email, role ('athlete' | 'coach')
- training_records: record_id (uuid PK), user_id (FK), record_date (date),
  sleep_hours (numeric), fatigue_level (int), condition (varchar),
  running_distance (numeric), training_content (text), feelings (text)
  + UNIQUE (user_id, record_date) to prevent duplicate same-day records
- meal_photos: photo_id (uuid PK), record_id (FK, ON DELETE CASCADE), photo_url (text), created_at
- coach_athletes: id (uuid PK), coach_id (FK), athlete_id (FK) + UNIQUE (coach_id, athlete_id)

3. Security
- RLS enabled on all 4 tables, policies scoped to authenticated users only.
- Athletes: full CRUD on own records and photos. Coaches: read-only on linked athletes' records.
- meal_photos access goes through the parent training_record's owner (or linked coach).
- coach_athletes: coaches manage their own links; athletes can read links about themselves.
- Grants to authenticated for the Data API.
*/

CREATE TABLE IF NOT EXISTS users (
  user_id uuid PRIMARY KEY,
  name varchar NOT NULL,
  email varchar NOT NULL,
  role varchar NOT NULL CHECK (role IN ('athlete', 'coach'))
);

CREATE TABLE IF NOT EXISTS training_records (
  record_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  record_date date NOT NULL,
  sleep_hours numeric,
  fatigue_level integer,
  condition varchar,
  running_distance numeric,
  training_content text,
  feelings text,
  UNIQUE (user_id, record_date)
);

CREATE TABLE IF NOT EXISTS meal_photos (
  photo_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id uuid NOT NULL REFERENCES training_records(record_id) ON DELETE CASCADE,
  photo_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS coach_athletes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id uuid NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  athlete_id uuid NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  UNIQUE (coach_id, athlete_id)
);

CREATE INDEX IF NOT EXISTS idx_training_records_user_date ON training_records(user_id, record_date);
CREATE INDEX IF NOT EXISTS idx_meal_photos_record ON meal_photos(record_id);
CREATE INDEX IF NOT EXISTS idx_coach_athletes_coach ON coach_athletes(coach_id);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE training_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE coach_athletes ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON training_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON meal_photos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON coach_athletes TO authenticated;

-- users: everyone logged-in can see profiles (needed for coach to find athletes / athlete names)
DROP POLICY IF EXISTS "select_users" ON users;
CREATE POLICY "select_users" ON users FOR SELECT
TO authenticated USING (true);

DROP POLICY IF EXISTS "insert_own_user" ON users;
CREATE POLICY "insert_own_user" ON users FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_user" ON users;
CREATE POLICY "update_own_user" ON users FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_user" ON users;
CREATE POLICY "delete_own_user" ON users FOR DELETE
TO authenticated USING (auth.uid() = user_id);

-- training_records: owner full CRUD, linked coach read-only
DROP POLICY IF EXISTS "select_own_or_coached_records" ON training_records;
CREATE POLICY "select_own_or_coached_records" ON training_records FOR SELECT
TO authenticated USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM coach_athletes ca
    WHERE ca.athlete_id = training_records.user_id
      AND ca.coach_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "insert_own_records" ON training_records;
CREATE POLICY "insert_own_records" ON training_records FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_records" ON training_records;
CREATE POLICY "update_own_records" ON training_records FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_records" ON training_records;
CREATE POLICY "delete_own_records" ON training_records FOR DELETE
TO authenticated USING (auth.uid() = user_id);

-- meal_photos: access through the parent record (owner or linked coach)
DROP POLICY IF EXISTS "select_meal_photos_via_record" ON meal_photos;
CREATE POLICY "select_meal_photos_via_record" ON meal_photos FOR SELECT
TO authenticated USING (
  EXISTS (
    SELECT 1 FROM training_records tr
    WHERE tr.record_id = meal_photos.record_id
      AND (
        auth.uid() = tr.user_id
        OR EXISTS (
          SELECT 1 FROM coach_athletes ca
          WHERE ca.athlete_id = tr.user_id AND ca.coach_id = auth.uid()
        )
      )
  )
);

DROP POLICY IF EXISTS "insert_own_meal_photos" ON meal_photos;
CREATE POLICY "insert_own_meal_photos" ON meal_photos FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (
    SELECT 1 FROM training_records tr
    WHERE tr.record_id = meal_photos.record_id AND tr.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "delete_own_meal_photos" ON meal_photos;
CREATE POLICY "delete_own_meal_photos" ON meal_photos FOR DELETE
TO authenticated USING (
  EXISTS (
    SELECT 1 FROM training_records tr
    WHERE tr.record_id = meal_photos.record_id AND tr.user_id = auth.uid()
  )
);

-- coach_athletes: coach manages own links, athlete can read links about self
DROP POLICY IF EXISTS "select_coach_athletes" ON coach_athletes;
CREATE POLICY "select_coach_athletes" ON coach_athletes FOR SELECT
TO authenticated USING (auth.uid() = coach_id OR auth.uid() = athlete_id);

DROP POLICY IF EXISTS "insert_coach_athletes" ON coach_athletes;
CREATE POLICY "insert_coach_athletes" ON coach_athletes FOR INSERT
TO authenticated WITH CHECK (auth.uid() = coach_id);

DROP POLICY IF EXISTS "delete_coach_athletes" ON coach_athletes;
CREATE POLICY "delete_coach_athletes" ON coach_athletes FOR DELETE
TO authenticated USING (auth.uid() = coach_id);