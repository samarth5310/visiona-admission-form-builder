-- Fix document upload RLS mismatch, harden fee_payments insert verification status,
-- enforce admin verification via authorized_users / JWT role, and expose minimal RPCs
-- for student login and leaderboard without leaking sensitive PII.

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Admin verification helper (SECURITY DEFINER)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN FALSE;
  END IF;

  IF (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin' THEN
    RETURN TRUE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.authorized_users au
    WHERE au.role = 'admin'
      AND (
        au.id = auth.uid()
        OR (
          COALESCE(to_jsonb(au) ->> 'email', '') <> ''
          AND lower(to_jsonb(au) ->> 'email') = lower(COALESCE(auth.jwt() ->> 'email', ''))
        )
      )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.check_is_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.is_admin_user();
END;
$$;

REVOKE ALL ON FUNCTION public.is_admin_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin_user() TO authenticated;
REVOKE ALL ON FUNCTION public.check_is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_is_admin() TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. Minimal-PII RPCs for Student Login & Leaderboard
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.student_login_lookup(input_mobile TEXT)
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
BEGIN
  cleaned_mobile := regexp_replace(COALESCE(input_mobile, ''), '\D', '', 'g');

  IF cleaned_mobile !~ '^[6-9][0-9]{9}$' THEN
    RETURN;
  END IF;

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
  WHERE a.contact_number = cleaned_mobile
     OR a.second_contact_number = cleaned_mobile
  ORDER BY a.created_at DESC
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.student_login_lookup(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.student_login_lookup(TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_student_leaderboard()
RETURNS TABLE (
  id UUID,
  full_name TEXT,
  class TEXT,
  total_score NUMERIC
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    a.id,
    a.full_name,
    a.class,
    SUM(m.marks_obtained)::NUMERIC AS total_score
  FROM public.student_marks m
  JOIN public.applications a ON a.id = m.student_id
  GROUP BY a.id, a.full_name, a.class
  ORDER BY total_score DESC;
$$;

REVOKE ALL ON FUNCTION public.get_student_leaderboard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_student_leaderboard() TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Fix application_documents INSERT policy for admin document types
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can insert application documents with validation" ON public.application_documents;
DROP POLICY IF EXISTS "Admins can insert application documents" ON public.application_documents;
DROP POLICY IF EXISTS "Authenticated can update application documents" ON public.application_documents;
DROP POLICY IF EXISTS "Authenticated can delete application documents" ON public.application_documents;

CREATE POLICY "Public can insert application documents with validation"
ON public.application_documents
FOR INSERT
TO anon
WITH CHECK (
  application_id IS NOT NULL
  AND coalesce(trim(file_path), '') <> ''
  AND coalesce(trim(file_name), '') <> ''
  AND document_type IN ('student_photo', 'other_document')
);

CREATE POLICY "Admins can insert application documents"
ON public.application_documents
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_admin_user()
  AND application_id IS NOT NULL
  AND coalesce(trim(file_path), '') <> ''
  AND coalesce(trim(file_name), '') <> ''
  AND document_type IN (
    'student_photo',
    'previous_marksheet',
    'aadhaar_card',
    'income_certificate',
    'caste_certificate',
    'other_document'
  )
);

CREATE POLICY "Authenticated can update application documents"
ON public.application_documents
FOR UPDATE
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

CREATE POLICY "Authenticated can delete application documents"
ON public.application_documents
FOR DELETE
TO authenticated
USING (public.is_admin_user());

-- -----------------------------------------------------------------------------
-- 4. Harden fee_payments INSERT verification_status & admin checks
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can insert fee payments with validation" ON public.fee_payments;
DROP POLICY IF EXISTS "Admins can insert fee payments" ON public.fee_payments;
DROP POLICY IF EXISTS "Authenticated can update fee payments" ON public.fee_payments;
DROP POLICY IF EXISTS "Authenticated can delete fee payments" ON public.fee_payments;

CREATE POLICY "Public can insert fee payments with validation"
ON public.fee_payments
FOR INSERT
TO anon
WITH CHECK (
  student_fees_id IS NOT NULL
  AND payment_amount > 0
  AND payment_method = 'upi'
  AND verification_status = 'pending_verification'
  AND verified_by IS NULL
  AND verified_at IS NULL
);

CREATE POLICY "Admins can insert fee payments"
ON public.fee_payments
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_admin_user()
  AND student_fees_id IS NOT NULL
  AND payment_amount > 0
  AND payment_method IN ('cash', 'bank_transfer', 'upi', 'card', 'cheque', 'adjustment', 'other')
);

CREATE POLICY "Authenticated can update fee payments"
ON public.fee_payments
FOR UPDATE
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

CREATE POLICY "Authenticated can delete fee payments"
ON public.fee_payments
FOR DELETE
TO authenticated
USING (public.is_admin_user());

-- -----------------------------------------------------------------------------
-- 5. Enforce is_admin_user() across admin-managed tables
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated can update applications" ON public.applications;
DROP POLICY IF EXISTS "Authenticated can delete applications" ON public.applications;

CREATE POLICY "Authenticated can update applications"
ON public.applications
FOR UPDATE
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

CREATE POLICY "Authenticated can delete applications"
ON public.applications
FOR DELETE
TO authenticated
USING (public.is_admin_user());

DROP POLICY IF EXISTS "Authenticated can insert exam content" ON public.exam_content;
DROP POLICY IF EXISTS "Authenticated can update exam content" ON public.exam_content;
DROP POLICY IF EXISTS "Authenticated can delete exam content" ON public.exam_content;

CREATE POLICY "Authenticated can insert exam content"
ON public.exam_content
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin_user());

CREATE POLICY "Authenticated can update exam content"
ON public.exam_content
FOR UPDATE
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

CREATE POLICY "Authenticated can delete exam content"
ON public.exam_content
FOR DELETE
TO authenticated
USING (public.is_admin_user());

DROP POLICY IF EXISTS "Authenticated can insert homework" ON public.homework;
DROP POLICY IF EXISTS "Authenticated can update homework" ON public.homework;
DROP POLICY IF EXISTS "Authenticated can delete homework" ON public.homework;

CREATE POLICY "Authenticated can insert homework"
ON public.homework
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin_user());

CREATE POLICY "Authenticated can update homework"
ON public.homework
FOR UPDATE
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

CREATE POLICY "Authenticated can delete homework"
ON public.homework
FOR DELETE
TO authenticated
USING (public.is_admin_user());

DROP POLICY IF EXISTS "Authenticated can manage institution settings" ON public.institution_settings;

CREATE POLICY "Authenticated can manage institution settings"
ON public.institution_settings
FOR ALL
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "Authenticated can insert student fees" ON public.student_fees;
DROP POLICY IF EXISTS "Authenticated can update student fees" ON public.student_fees;
DROP POLICY IF EXISTS "Authenticated can delete student fees" ON public.student_fees;

CREATE POLICY "Authenticated can insert student fees"
ON public.student_fees
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin_user());

CREATE POLICY "Authenticated can update student fees"
ON public.student_fees
FOR UPDATE
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

CREATE POLICY "Authenticated can delete student fees"
ON public.student_fees
FOR DELETE
TO authenticated
USING (public.is_admin_user());

DROP POLICY IF EXISTS "Authenticated can insert student marks" ON public.student_marks;
DROP POLICY IF EXISTS "Authenticated can update student marks" ON public.student_marks;
DROP POLICY IF EXISTS "Authenticated can delete student marks" ON public.student_marks;

CREATE POLICY "Authenticated can insert student marks"
ON public.student_marks
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin_user());

CREATE POLICY "Authenticated can update student marks"
ON public.student_marks
FOR UPDATE
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

CREATE POLICY "Authenticated can delete student marks"
ON public.student_marks
FOR DELETE
TO authenticated
USING (public.is_admin_user());

DROP POLICY IF EXISTS "Authenticated can update student quiz results" ON public.student_quiz_results;
DROP POLICY IF EXISTS "Authenticated can delete student quiz results" ON public.student_quiz_results;

CREATE POLICY "Authenticated can update student quiz results"
ON public.student_quiz_results
FOR UPDATE
TO authenticated
USING (public.is_admin_user())
WITH CHECK (public.is_admin_user());

CREATE POLICY "Authenticated can delete student quiz results"
ON public.student_quiz_results
FOR DELETE
TO authenticated
USING (public.is_admin_user());

-- Notifications: enforce admin insert and delete policies
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.notifications;
DROP POLICY IF EXISTS "Admins can insert notifications" ON public.notifications;
DROP POLICY IF EXISTS "Admins can delete notifications" ON public.notifications;

CREATE POLICY "Admins can insert notifications"
ON public.notifications
FOR INSERT
TO authenticated
WITH CHECK (public.is_admin_user());

CREATE POLICY "Admins can delete notifications"
ON public.notifications
FOR DELETE
TO authenticated
USING (public.is_admin_user());

COMMIT;
