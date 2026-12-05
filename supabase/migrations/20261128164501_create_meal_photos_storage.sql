/*
# Training Record - Create meal_photos storage bucket + storage policies

1. Storage
- Create private bucket `meal_photos` (50MB file limit, common image MIME types).
- Objects stored under `{user_id}/{record_id}/{filename}`.

2. Security
- RLS-style policies on storage.objects:
  - Owner (athlete) can insert/read/update/delete their own files.
  - Linked coach can read the athlete's files.
  - Unauthenticated users cannot access anything.
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('meal_photos', 'meal_photos', false, 10485760, ARRAY['image/jpeg','image/png','image/gif','image/webp'])
ON CONFLICT (id) DO UPDATE
SET file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "athlete_insert_meal_photos" ON storage.objects;
CREATE POLICY "athlete_insert_meal_photos" ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'meal_photos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "athlete_read_meal_photos" ON storage.objects;
CREATE POLICY "athlete_read_meal_photos" ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'meal_photos'
  AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR EXISTS (
      SELECT 1 FROM coach_athletes ca
      WHERE ca.athlete_id::text = (storage.foldername(name))[1]
        AND ca.coach_id = auth.uid()
    )
  )
);

DROP POLICY IF EXISTS "athlete_update_meal_photos" ON storage.objects;
CREATE POLICY "athlete_update_meal_photos" ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'meal_photos' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'meal_photos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "athlete_delete_meal_photos" ON storage.objects;
CREATE POLICY "athlete_delete_meal_photos" ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'meal_photos' AND (storage.foldername(name))[1] = auth.uid()::text);