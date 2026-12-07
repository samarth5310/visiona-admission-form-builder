-- 1. Teacher vs Super Admin role helpers (backward-compatible with existing admins)
-- 2. Dynamic R2-backed achievers gallery table
-- 3. Public admission_inquiries table for Landing page registrations

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Role Separation Helpers
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_staff_role()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  jwt_role TEXT;
  db_role TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;

  jwt_role := COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '');
  IF jwt_role IN ('admin', 'teacher') THEN
    RETURN jwt_role;
  END IF;

  SELECT au.role
  INTO db_role
  FROM public.authorized_users au
  WHERE au.role IN ('admin', 'teacher')
    AND COALESCE(au.is_active, TRUE) = TRUE
    AND (
      au.id = auth.uid()
      OR (
        COALESCE(to_jsonb(au) ->> 'email', '') <> ''
        AND lower(to_jsonb(au) ->> 'email') = lower(COALESCE(auth.jwt() ->> 'email', ''))
      )
    )
  ORDER BY CASE WHEN au.role = 'admin' THEN 0 ELSE 1 END
  LIMIT 1;

  RETURN db_role;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.get_staff_role() IN ('admin', 'teacher');
END;
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.get_staff_role() = 'admin';
END;
$$;

REVOKE ALL ON FUNCTION public.get_staff_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_staff_role() TO authenticated;
REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;

-- Restrict sensitive tables (fees, settings, authorized_users) strictly to Super Admin ('admin')
DROP POLICY IF EXISTS "Authenticated can manage institution settings" ON public.institution_settings;
CREATE POLICY "Super admins can manage institution settings"
ON public.institution_settings
FOR ALL
TO authenticated
USING (public.is_super_admin())
WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Authenticated can insert student fees" ON public.student_fees;
DROP POLICY IF EXISTS "Authenticated can update student fees" ON public.student_fees;
DROP POLICY IF EXISTS "Authenticated can delete student fees" ON public.student_fees;

CREATE POLICY "Super admins can insert student fees"
ON public.student_fees FOR INSERT TO authenticated
WITH CHECK (public.is_super_admin());

CREATE POLICY "Super admins can update student fees"
ON public.student_fees FOR UPDATE TO authenticated
USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "Super admins can delete student fees"
ON public.student_fees FOR DELETE TO authenticated
USING (public.is_super_admin());

DROP POLICY IF EXISTS "Admins can insert fee payments" ON public.fee_payments;
DROP POLICY IF EXISTS "Authenticated can update fee payments" ON public.fee_payments;
DROP POLICY IF EXISTS "Authenticated can delete fee payments" ON public.fee_payments;

CREATE POLICY "Super admins can insert fee payments"
ON public.fee_payments FOR INSERT TO authenticated
WITH CHECK (
  public.is_super_admin()
  AND student_fees_id IS NOT NULL
  AND payment_amount > 0
  AND payment_method IN ('cash', 'bank_transfer', 'upi', 'card', 'cheque', 'adjustment', 'other')
);

CREATE POLICY "Super admins can update fee payments"
ON public.fee_payments FOR UPDATE TO authenticated
USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "Super admins can delete fee payments"
ON public.fee_payments FOR DELETE TO authenticated
USING (public.is_super_admin());

-- Allow Super Admins to manage staff roles in authorized_users
DROP POLICY IF EXISTS "Super admins can manage authorized_users" ON public.authorized_users;
CREATE POLICY "Super admins can manage authorized_users"
ON public.authorized_users
FOR ALL
TO authenticated
USING (public.is_super_admin())
WITH CHECK (public.is_super_admin());

-- -----------------------------------------------------------------------------
-- 2. Dynamic Achievers Gallery Table (R2-Backed)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.achievers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_name TEXT NOT NULL,
  exam_name TEXT NOT NULL,
  rank_or_score TEXT,
  year INTEGER DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER,
  image_path TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.achievers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read achievers" ON public.achievers;
CREATE POLICY "Public can read achievers"
ON public.achievers FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Staff can manage achievers" ON public.achievers;
CREATE POLICY "Staff can manage achievers"
ON public.achievers FOR ALL
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

-- -----------------------------------------------------------------------------
-- 3. Public Admission Inquiries Table
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admission_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_name TEXT NOT NULL,
  parent_name TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  current_class TEXT NOT NULL,
  target_exam TEXT,
  residency_type TEXT DEFAULT 'non_residential',
  city TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admission_inquiries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can submit admission inquiries" ON public.admission_inquiries;
CREATE POLICY "Public can submit admission inquiries"
ON public.admission_inquiries FOR INSERT
TO anon, authenticated
WITH CHECK (
  coalesce(trim(student_name), '') <> ''
  AND coalesce(trim(parent_name), '') <> ''
  AND coalesce(trim(contact_number), '') <> ''
  AND status = 'pending'
);

DROP POLICY IF EXISTS "Staff can read and manage inquiries" ON public.admission_inquiries;
CREATE POLICY "Staff can read and manage inquiries"
ON public.admission_inquiries FOR SELECT
TO authenticated
USING (public.is_admin_user());

CREATE POLICY "Staff can update inquiries"
ON public.admission_inquiries FOR UPDATE
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

CREATE POLICY "Staff can delete inquiries"
ON public.admission_inquiries FOR DELETE
TO authenticated
USING (public.is_admin_user());

COMMIT;
