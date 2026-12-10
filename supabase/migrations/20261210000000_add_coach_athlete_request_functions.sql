CREATE TABLE IF NOT EXISTS public.coach_athlete_requests (
  request_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id uuid NOT NULL
    REFERENCES public.users(user_id) ON DELETE CASCADE,
  athlete_id uuid NOT NULL
    REFERENCES public.users(user_id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CONSTRAINT coach_athlete_requests_not_self
    CHECK (coach_id <> athlete_id),
  CONSTRAINT coach_athlete_requests_response_time
    CHECK (
      (status = 'pending' AND responded_at IS NULL)
      OR (status <> 'pending' AND responded_at IS NOT NULL)
    )
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.coach_athlete_requests'::regclass
      AND conname = 'coach_athlete_requests_not_self'
  ) THEN
    ALTER TABLE public.coach_athlete_requests
      ADD CONSTRAINT coach_athlete_requests_not_self
      CHECK (coach_id <> athlete_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.coach_athlete_requests'::regclass
      AND conname = 'coach_athlete_requests_response_time'
  ) THEN
    ALTER TABLE public.coach_athlete_requests
      ADD CONSTRAINT coach_athlete_requests_response_time
      CHECK (
        (status = 'pending' AND responded_at IS NULL)
        OR (status <> 'pending' AND responded_at IS NOT NULL)
      );
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS coach_athlete_requests_one_pending_idx
  ON public.coach_athlete_requests (coach_id, athlete_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS coach_athlete_requests_athlete_status_idx
  ON public.coach_athlete_requests (athlete_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS coach_athlete_requests_coach_status_idx
  ON public.coach_athlete_requests (coach_id, status, created_at DESC);

CREATE OR REPLACE FUNCTION public.search_athletes_by_name(p_query text)
RETURNS TABLE (athlete_id uuid, athlete_name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_query text;
  v_pattern text;
BEGIN
  IF v_user_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.users AS coach
    WHERE coach.user_id = v_user_id
      AND coach.role = 'coach'
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = '指導者のみ選手を検索できます。';
  END IF;

  v_query := NULLIF(BTRIM(p_query), '');
  IF v_query IS NULL OR CHAR_LENGTH(v_query) < 2 THEN
    RETURN;
  END IF;

  v_pattern :=
    '%' ||
    REPLACE(
      REPLACE(
        REPLACE(v_query, E'\\', E'\\\\'),
        '%',
        E'\\%'
      ),
      '_',
      E'\\_'
    ) ||
    '%';

  RETURN QUERY
  SELECT athlete.user_id, athlete.name::text
  FROM public.users AS athlete
  WHERE athlete.role = 'athlete'
    AND athlete.user_id <> v_user_id
    AND athlete.name ILIKE v_pattern ESCAPE E'\\'
    AND NOT EXISTS (
      SELECT 1
      FROM public.coach_athletes AS link
      WHERE link.coach_id = v_user_id
        AND link.athlete_id = athlete.user_id
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.coach_athlete_requests AS request
      WHERE request.coach_id = v_user_id
        AND request.athlete_id = athlete.user_id
        AND request.status = 'pending'
    )
  ORDER BY athlete.name
  LIMIT 10;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_coach_athlete_request(
  p_athlete_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_coach_id uuid := auth.uid();
  v_request_id uuid;
BEGIN
  IF v_coach_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.users AS coach
    WHERE coach.user_id = v_coach_id
      AND coach.role = 'coach'
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = '指導者のみ紐づけ申請を送信できます。';
  END IF;

  IF p_athlete_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.users AS athlete
    WHERE athlete.user_id = p_athlete_id
      AND athlete.role = 'athlete'
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = '申請先の選手が見つかりません。';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.coach_athletes AS link
    WHERE link.coach_id = v_coach_id
      AND link.athlete_id = p_athlete_id
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23505',
      MESSAGE = 'この選手とはすでに紐づいています。';
  END IF;

  INSERT INTO public.coach_athlete_requests (coach_id, athlete_id)
  VALUES (v_coach_id, p_athlete_id)
  RETURNING request_id INTO v_request_id;

  RETURN v_request_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_to_coach_athlete_request(
  p_request_id uuid,
  p_decision text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_athlete_id uuid := auth.uid();
  v_request public.coach_athlete_requests%ROWTYPE;
BEGIN
  IF v_athlete_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'ログインが必要です。';
  END IF;

  IF p_decision IS NULL OR p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = '承認または拒否を指定してください。';
  END IF;

  SELECT request.*
  INTO v_request
  FROM public.coach_athlete_requests AS request
  WHERE request.request_id = p_request_id
  FOR UPDATE;

  IF NOT FOUND OR v_request.athlete_id <> v_athlete_id THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'この申請を操作する権限がありません。';
  END IF;

  IF v_request.status <> 'pending' THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'この申請はすでに処理されています。';
  END IF;

  IF p_decision = 'approved' THEN
    INSERT INTO public.coach_athletes (coach_id, athlete_id)
    VALUES (v_request.coach_id, v_request.athlete_id)
    ON CONFLICT (coach_id, athlete_id) DO NOTHING;
  END IF;

  UPDATE public.coach_athlete_requests
  SET status = p_decision,
      responded_at = now()
  WHERE request_id = p_request_id;

  RETURN p_decision;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_coach_athlete_request(
  p_request_id uuid
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_coach_id uuid := auth.uid();
BEGIN
  IF v_coach_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'ログインが必要です。';
  END IF;

  UPDATE public.coach_athlete_requests AS request
  SET status = 'cancelled',
      responded_at = now()
  WHERE request.request_id = p_request_id
    AND request.coach_id = v_coach_id
    AND request.status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = '取消可能な申請が見つかりません。';
  END IF;

  RETURN 'cancelled';
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_coach_athlete_requests()
RETURNS TABLE (
  request_id uuid,
  status text,
  direction text,
  other_user_id uuid,
  other_name text,
  other_email text,
  created_at timestamptz,
  responded_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'ログインが必要です。';
  END IF;

  RETURN QUERY
  SELECT
    request.request_id,
    request.status,
    CASE
      WHEN request.coach_id = v_user_id THEN 'sent'::text
      ELSE 'received'::text
    END,
    CASE
      WHEN request.coach_id = v_user_id THEN athlete.user_id
      ELSE coach.user_id
    END,
    CASE
      WHEN request.coach_id = v_user_id THEN athlete.name::text
      ELSE coach.name::text
    END,
    CASE
      WHEN request.athlete_id = v_user_id THEN coach.email::text
      ELSE NULL::text
    END,
    request.created_at,
    request.responded_at
  FROM public.coach_athlete_requests AS request
  JOIN public.users AS coach
    ON coach.user_id = request.coach_id
  JOIN public.users AS athlete
    ON athlete.user_id = request.athlete_id
  WHERE request.coach_id = v_user_id
     OR request.athlete_id = v_user_id
  ORDER BY request.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.search_athletes_by_name(text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_coach_athlete_request(uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.respond_to_coach_athlete_request(uuid, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cancel_coach_athlete_request(uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_my_coach_athlete_requests()
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.search_athletes_by_name(text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_coach_athlete_request(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_coach_athlete_request(uuid, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_coach_athlete_request(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_coach_athlete_requests()
  TO authenticated;

REVOKE ALL ON TABLE public.coach_athlete_requests
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.coach_athlete_requests
  TO authenticated;

ALTER TABLE public.coach_athlete_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS coach_athlete_requests_read_participants
  ON public.coach_athlete_requests;
CREATE POLICY coach_athlete_requests_read_participants
  ON public.coach_athlete_requests
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = coach_id
    OR auth.uid() = athlete_id
  );

DROP POLICY IF EXISTS select_users ON public.users;
CREATE POLICY select_users
  ON public.users
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1
      FROM public.coach_athletes AS link
      WHERE (link.coach_id = auth.uid() AND link.athlete_id = user_id)
         OR (link.athlete_id = auth.uid() AND link.coach_id = user_id)
    )
  );

DROP POLICY IF EXISTS insert_coach_athletes ON public.coach_athletes;
REVOKE INSERT ON TABLE public.coach_athletes
  FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS delete_coach_athletes ON public.coach_athletes;
CREATE POLICY delete_coach_athletes
  ON public.coach_athletes
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = coach_id
    OR auth.uid() = athlete_id
  );
