-- OMR Tests & Answer Keys for physical OMR sheet scanning (Admin & Teacher)
CREATE TABLE IF NOT EXISTS public.omr_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_name TEXT NOT NULL,
  subject TEXT NOT NULL,
  total_questions INTEGER NOT NULL CHECK (total_questions IN (25, 50, 100)),
  marks_per_question NUMERIC NOT NULL DEFAULT 1,
  negative_marks NUMERIC NOT NULL DEFAULT 0,
  answer_key JSONB NOT NULL,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_omr_tests_created_at
  ON public.omr_tests (created_at DESC);

ALTER TABLE public.omr_tests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Staff can manage omr_tests" ON public.omr_tests;
CREATE POLICY "Staff can manage omr_tests"
  ON public.omr_tests
  FOR ALL
  TO authenticated
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());
