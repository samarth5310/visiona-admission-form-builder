-- Enforce per-test max attempts cleanly in PostgreSQL and sync mock test scores to student_marks for reporting & leaderboard.
BEGIN;

CREATE OR REPLACE FUNCTION public.enforce_mock_test_attempt_and_sync_marks()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  quiz_record RECORD;
  max_attempts INTEGER := 1;
  existing_count INTEGER := 0;
  resolved_subject TEXT;
  resolved_title TEXT;
BEGIN
  IF NEW.student_id IS NULL THEN
    RAISE EXCEPTION 'student_id is required for mock test results';
  END IF;

  IF NEW.content_id IS NOT NULL THEN
    SELECT id, subject, data
    INTO quiz_record
    FROM public.exam_content
    WHERE id = NEW.content_id;

    IF FOUND THEN
      IF (quiz_record.data ->> 'maxAttempts') ~ '^\d+$' THEN
        max_attempts := (quiz_record.data ->> 'maxAttempts')::INTEGER;
      END IF;

      SELECT COUNT(*)
      INTO existing_count
      FROM public.student_quiz_results
      WHERE student_id = NEW.student_id
        AND content_id = NEW.content_id;

      IF max_attempts > 0 AND existing_count >= max_attempts THEN
        RAISE EXCEPTION 'Maximum attempt limit (%) reached for this test', max_attempts;
      END IF;

      NEW.attempt_number := existing_count + 1;
      resolved_subject := COALESCE(NULLIF(trim(NEW.quiz_data ->> 'subject'), ''), quiz_record.subject, 'Practice Test');
      resolved_title := COALESCE(NULLIF(trim(NEW.quiz_data ->> 'title'), ''), quiz_record.data ->> 'title', 'Timed Mock Test');
    END IF;
  END IF;

  IF resolved_title IS NOT NULL AND NEW.total_questions > 0 THEN
    INSERT INTO public.student_marks (
      student_id,
      test_name,
      subject,
      marks_obtained,
      total_marks,
      test_date
    ) VALUES (
      NEW.student_id,
      resolved_title || ' (Mock #' || NEW.attempt_number || ')',
      resolved_subject,
      NEW.score,
      NEW.total_questions,
      CURRENT_DATE
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_mock_test_to_marks ON public.student_quiz_results;
CREATE TRIGGER trg_sync_mock_test_to_marks
BEFORE INSERT ON public.student_quiz_results
FOR EACH ROW
EXECUTE FUNCTION public.enforce_mock_test_attempt_and_sync_marks();

COMMIT;
