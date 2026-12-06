-- Require both registered mobile number and Date of Birth for student login lookup.
BEGIN;

DROP FUNCTION IF EXISTS public.student_login_lookup(TEXT);

CREATE OR REPLACE FUNCTION public.student_login_lookup(
  input_mobile TEXT,
  input_dob TEXT
)
RETURNS TABLE (
  id UUID,
  admission_number TEXT,
  full_name TEXT,
  class TEXT,
  father_name TEXT,
  contact_number TEXT,
  second_contact_number TEXT,
  email TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cleaned_mobile TEXT;
  cleaned_dob TEXT;
  parsed_dob DATE;
BEGIN
  cleaned_mobile := regexp_replace(COALESCE(input_mobile, ''), '\D', '', 'g');
  cleaned_dob := trim(COALESCE(input_dob, ''));

  IF cleaned_mobile !~ '^[6-9][0-9]{9}$' OR cleaned_dob = '' THEN
    RETURN;
  END IF;

  BEGIN
    IF cleaned_dob ~ '^\d{4}-\d{2}-\d{2}$' THEN
      parsed_dob := cleaned_dob::DATE;
    ELSIF cleaned_dob ~ '^\d{2}-\d{2}-\d{4}$' THEN
      parsed_dob := to_date(cleaned_dob, 'DD-MM-YYYY');
    ELSE
      RETURN;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RETURN;
  END;

  RETURN QUERY
  SELECT
    a.id,
    a.admission_number,
    a.full_name,
    a.class,
    a.father_name,
    a.contact_number,
    a.second_contact_number,
    a.email
  FROM public.applications a
  WHERE (a.contact_number = cleaned_mobile OR a.second_contact_number = cleaned_mobile)
    AND a.date_of_birth IS NOT NULL
    AND a.date_of_birth::DATE = parsed_dob
  ORDER BY a.created_at DESC
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.student_login_lookup(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.student_login_lookup(TEXT, TEXT) TO anon, authenticated;

COMMIT;
