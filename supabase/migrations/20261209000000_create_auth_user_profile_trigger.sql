CREATE OR REPLACE FUNCTION public.create_user_profile_for_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  profile_name text;
  profile_role text;
BEGIN
  profile_name := NULLIF(BTRIM(NEW.raw_user_meta_data ->> 'name'), '');
  profile_role := NEW.raw_user_meta_data ->> 'role';

  IF profile_role IS NULL OR profile_role NOT IN ('athlete', 'coach') THEN
    profile_role := 'athlete';
  END IF;

  INSERT INTO public.users (user_id, name, email, role)
  VALUES (
    NEW.id,
    COALESCE(
      profile_name,
      NULLIF(SPLIT_PART(COALESCE(NEW.email, ''), '@', 1), ''),
      'ユーザー'
    ),
    COALESCE(NEW.email, ''),
    profile_role
  );

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.create_user_profile_for_auth_user() FROM PUBLIC;

CREATE TRIGGER on_auth_user_created_create_profile
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.create_user_profile_for_auth_user();
