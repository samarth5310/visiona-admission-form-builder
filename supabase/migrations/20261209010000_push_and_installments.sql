-- 1. Android / Mobile Device Push Tokens (Firebase Cloud Messaging)
CREATE TABLE IF NOT EXISTS public.device_push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL DEFAULT 'android',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin', 'teacher')),
  student_id UUID REFERENCES public.applications(id) ON DELETE CASCADE,
  student_class TEXT,
  user_id UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_device_push_tokens_student ON public.device_push_tokens (student_id);
CREATE INDEX IF NOT EXISTS idx_device_push_tokens_role_class ON public.device_push_tokens (role, student_class);

ALTER TABLE public.device_push_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can view device push tokens" ON public.device_push_tokens;
CREATE POLICY "Staff can view device push tokens"
  ON public.device_push_tokens
  FOR SELECT
  TO authenticated
  USING (public.is_admin_user());

-- Safe upsert RPC for both student portal (anon) and staff (authenticated)
CREATE OR REPLACE FUNCTION public.register_device_push_token(
  p_token TEXT,
  p_platform TEXT DEFAULT 'android',
  p_role TEXT DEFAULT 'student',
  p_student_id UUID DEFAULT NULL,
  p_student_class TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(TRIM(p_token), '') = '' THEN
    RETURN;
  END IF;

  INSERT INTO public.device_push_tokens (
    token,
    platform,
    role,
    student_id,
    student_class,
    user_id,
    updated_at
  )
  VALUES (
    TRIM(p_token),
    COALESCE(NULLIF(TRIM(p_platform), ''), 'android'),
    CASE WHEN p_role IN ('student', 'admin', 'teacher') THEN p_role ELSE 'student' END,
    p_student_id,
    p_student_class,
    auth.uid(),
    now()
  )
  ON CONFLICT (token) DO UPDATE
  SET platform = EXCLUDED.platform,
      role = EXCLUDED.role,
      student_id = COALESCE(EXCLUDED.student_id, device_push_tokens.student_id),
      student_class = COALESCE(EXCLUDED.student_class, device_push_tokens.student_class),
      user_id = COALESCE(auth.uid(), device_push_tokens.user_id),
      updated_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.register_device_push_token(TEXT, TEXT, TEXT, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_device_push_token(TEXT, TEXT, TEXT, UUID, TEXT) TO anon, authenticated;

-- 2. Fee Installment Plans with Due Dates & Reminder Tracking
CREATE TABLE IF NOT EXISTS public.fee_installments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  installment_number INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  amount_due NUMERIC NOT NULL CHECK (amount_due > 0),
  paid_amount NUMERIC NOT NULL DEFAULT 0,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue')),
  last_reminded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fee_installments_app_due
  ON public.fee_installments (application_id, due_date ASC);

ALTER TABLE public.fee_installments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view fee_installments" ON public.fee_installments;
CREATE POLICY "Anyone can view fee_installments"
  ON public.fee_installments
  FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Super admins can manage fee_installments" ON public.fee_installments;
CREATE POLICY "Super admins can manage fee_installments"
  ON public.fee_installments
  FOR ALL
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());
