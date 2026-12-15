CREATE TABLE IF NOT EXISTS public.coach_athlete_unlink_requests (
  request_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id uuid NOT NULL
    REFERENCES public.users(user_id) ON DELETE CASCADE,
  athlete_id uuid NOT NULL
    REFERENCES public.users(user_id) ON DELETE CASCADE,
  requester_id uuid NOT NULL
    REFERENCES public.users(user_id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CONSTRAINT coach_athlete_unlink_requests_not_self
    CHECK (coach_id <> athlete_id),
  CONSTRAINT coach_athlete_unlink_requests_requester_is_participant
    CHECK (requester_id = coach_id OR requester_id = athlete_id),
  CONSTRAINT coach_athlete_unlink_requests_response_time
    CHECK (
      (status = 'pending' AND responded_at IS NULL)
      OR (status <> 'pending' AND responded_at IS NOT NULL)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS coach_athlete_unlink_requests_one_pending_idx
  ON public.coach_athlete_unlink_requests (coach_id, athlete_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS coach_athlete_unlink_requests_coach_created_idx
  ON public.coach_athlete_unlink_requests (coach_id, created_at DESC);

CREATE INDEX IF NOT EXISTS coach_athlete_unlink_requests_athlete_created_idx
  ON public.coach_athlete_unlink_requests (athlete_id, created_at DESC);

ALTER TABLE public.coach_athlete_unlink_requests ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.coach_athlete_unlink_requests
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.coach_athlete_unlink_requests
  TO authenticated;

DROP POLICY IF EXISTS coach_athlete_unlink_requests_read_participants
  ON public.coach_athlete_unlink_requests;
CREATE POLICY coach_athlete_unlink_requests_read_participants
  ON public.coach_athlete_unlink_requests
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = coach_id
    OR auth.uid() = athlete_id
  );

CREATE OR REPLACE FUNCTION public.create_coach_athlete_unlink_request(
  p_other_user_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_coach_id uuid;
  v_athlete_id uuid;
  v_request_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'ログインが必要です。';
  END IF;

  IF p_other_user_id IS NULL OR p_other_user_id = v_user_id THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = '解除する相手を指定してください。';
  END IF;

  SELECT link.coach_id, link.athlete_id
  INTO v_coach_id, v_athlete_id
  FROM public.coach_athletes AS link
  WHERE (link.coach_id = v_user_id AND link.athlete_id = p_other_user_id)
     OR (link.athlete_id = v_user_id AND link.coach_id = p_other_user_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = '解除できる紐づけが見つかりません。';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.users AS coach
    JOIN public.users AS athlete ON athlete.user_id = v_athlete_id
    WHERE coach.user_id = v_coach_id
      AND coach.role = 'coach'
      AND athlete.role = 'athlete'
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = '指導者と選手の組み合わせを確認できません。';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.coach_athlete_unlink_requests AS request
    WHERE request.coach_id = v_coach_id
      AND request.athlete_id = v_athlete_id
      AND request.status = 'pending'
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23505',
      MESSAGE = 'この紐づけには承認待ちの解除申請があります。';
  END IF;

  INSERT INTO public.coach_athlete_unlink_requests (
    coach_id,
    athlete_id,
    requester_id
  )
  VALUES (v_coach_id, v_athlete_id, v_user_id)
  RETURNING request_id INTO v_request_id;

  RETURN v_request_id;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION USING
      ERRCODE = '23505',
      MESSAGE = 'この紐づけには承認待ちの解除申請があります。';
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_to_coach_athlete_unlink_request(
  p_request_id uuid,
  p_decision text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_request public.coach_athlete_unlink_requests%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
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
  FROM public.coach_athlete_unlink_requests AS request
  WHERE request.request_id = p_request_id
  FOR UPDATE;

  IF NOT FOUND
     OR (v_request.coach_id <> v_user_id AND v_request.athlete_id <> v_user_id) THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'この解除申請を操作する権限がありません。';
  END IF;

  IF v_request.requester_id = v_user_id THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = '解除を申請した本人は応答できません。';
  END IF;

  IF v_request.status <> 'pending' THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'この解除申請はすでに処理されています。';
  END IF;

  IF p_decision = 'approved' THEN
    DELETE FROM public.coach_athletes AS link
    WHERE link.coach_id = v_request.coach_id
      AND link.athlete_id = v_request.athlete_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION USING
        ERRCODE = '22023',
        MESSAGE = '解除対象の紐づけが見つかりません。';
    END IF;
  END IF;

  UPDATE public.coach_athlete_unlink_requests
  SET status = p_decision,
      responded_at = now()
  WHERE request_id = p_request_id;

  RETURN p_decision;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_coach_athlete_unlink_requests()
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
      WHEN request.requester_id = v_user_id THEN 'sent'::text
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
      WHEN request.coach_id = v_user_id THEN athlete.email::text
      ELSE coach.email::text
    END,
    request.created_at,
    request.responded_at
  FROM public.coach_athlete_unlink_requests AS request
  JOIN public.users AS coach ON coach.user_id = request.coach_id
  JOIN public.users AS athlete ON athlete.user_id = request.athlete_id
  WHERE request.coach_id = v_user_id
     OR request.athlete_id = v_user_id
  ORDER BY request.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.create_coach_athlete_unlink_request(uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.respond_to_coach_athlete_unlink_request(uuid, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_my_coach_athlete_unlink_requests()
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_coach_athlete_unlink_request(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_coach_athlete_unlink_request(uuid, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_coach_athlete_unlink_requests()
  TO authenticated;

DROP POLICY IF EXISTS delete_coach_athletes
  ON public.coach_athletes;
DROP POLICY IF EXISTS "delete_coach_athletes"
  ON public.coach_athletes;
REVOKE DELETE ON TABLE public.coach_athletes
  FROM PUBLIC, anon, authenticated;
