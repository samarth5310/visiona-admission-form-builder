-- Enable staff/teacher login lookup by mobile number -> email
-- Safely ensures authorized_users.email exists and also falls back to auth.users.email via au.id.
ALTER TABLE public.authorized_users
  ADD COLUMN IF NOT EXISTS email TEXT;

CREATE OR REPLACE FUNCTION public.staff_email_by_mobile(input_mobile TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT COALESCE(NULLIF(au.email, ''), u.email)
  FROM public.authorized_users au
  LEFT JOIN auth.users u ON u.id = au.id
  WHERE COALESCE(au.is_active, TRUE) = TRUE
    AND au.role IN ('admin', 'teacher')
    AND (
      au.mobile_number = TRIM(input_mobile)
      OR regexp_replace(COALESCE(au.mobile_number, ''), '[^0-9]', '', 'g') = regexp_replace(COALESCE(input_mobile, ''), '[^0-9]', '', 'g')
    )
  ORDER BY au.created_at ASC
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.staff_email_by_mobile(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_email_by_mobile(TEXT) TO anon, authenticated;
