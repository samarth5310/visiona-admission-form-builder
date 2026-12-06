import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  ClipboardList,
  ArrowLeft,
  ExternalLink,
  GraduationCap,
  Users,
  Globe,
  Clock,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Lock,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import BrandLoader from './BrandLoader';

interface StudentQuizProps {
  studentData: any;
  isDarkMode?: boolean;
}

interface MockQuestion {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
}

interface QuizAttemptRow {
  id: string;
  content_id: string | null;
  attempt_number: number;
  score: number;
  total_questions: number;
  created_at: string;
  quiz_data: any;
}

const getEmbedUrl = (url: string): string => {
  if (!url) return '';
  const cleaned = url.split('?')[0].replace(/\/formResponse$/, '/viewform');
  return cleaned.includes('?') ? `${cleaned}&embedded=true` : `${cleaned}?embedded=true`;
};

const formatTimer = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const StudentQuiz = ({ studentData }: StudentQuizProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activeQuiz, setActiveQuiz] = useState<any | null>(null);
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [savingScore, setSavingScore] = useState(false);
  const submitGuardRef = useRef(false);

  const { data: quizBundle, isLoading: loading } = useQuery({
    queryKey: ['student-quizzes', studentData?.id, studentData?.class],
    enabled: Boolean(studentData?.id),
    queryFn: async () => {
      const [contentRes, resultsRes] = await Promise.all([
        supabase
          .from('exam_content')
          .select('*')
          .in('content_type', ['form_link', 'mock_test'])
          .order('created_at', { ascending: false }),
        supabase
          .from('student_quiz_results')
          .select('id, content_id, attempt_number, score, total_questions, created_at, quiz_data')
          .eq('student_id', studentData.id)
          .order('created_at', { ascending: false }),
      ]);

      if (contentRes.error) throw contentRes.error;

      const filteredQuizzes = (contentRes.data || []).filter((q: any) => {
        const noTarget = !q.target_class && !q.target_student_id;
        const classMatch =
          q.target_class &&
          q.target_class.toLowerCase() === (studentData.class || '').toLowerCase();
        const studentMatch =
          q.target_student_id &&
          (q.target_student_id === studentData.id ||
            q.target_student_id === studentData.admission_number);
        return noTarget || classMatch || studentMatch;
      });

      const attemptsByQuiz: Record<string, QuizAttemptRow[]> = {};
      (resultsRes.data || []).forEach((row: QuizAttemptRow) => {
        if (!row.content_id) return;
        if (!attemptsByQuiz[row.content_id]) {
          attemptsByQuiz[row.content_id] = [];
        }
        attemptsByQuiz[row.content_id].push(row);
      });

      return { quizzes: filteredQuizzes, attemptsByQuiz };
    },
  });

  const quizzes = quizBundle?.quizzes || [];
  const attemptsByQuiz = quizBundle?.attemptsByQuiz || {};

  const finalizeMockTest = async () => {
    if (!activeQuiz || activeQuiz.content_type !== 'mock_test' || submitGuardRef.current) {
      return;
    }

    submitGuardRef.current = true;
    setSubmitted(true);
    setSavingScore(true);

    try {
      const quizData = (activeQuiz.data || {}) as {
        title?: string;
        maxAttempts?: number;
        questions?: MockQuestion[];
      };
      const questions: MockQuestion[] = Array.isArray(quizData.questions) ? quizData.questions : [];
      const totalQ = questions.length;
      if (totalQ === 0 || !studentData?.id) return;

      const correctCount = questions.reduce(
        (acc, q, idx) => (answers[idx] === q.correctAnswer ? acc + 1 : acc),
        0
      );
      const existingAttempts = attemptsByQuiz[activeQuiz.id] || [];
      const pct = Math.round((correctCount / totalQ) * 100);

      const { error } = await supabase.from('student_quiz_results').insert({
        student_id: studentData.id,
        content_id: activeQuiz.id,
        attempt_number: existingAttempts.length + 1,
        exam_type: activeQuiz.exam_type || 'navodaya',
        score: correctCount,
        total_questions: totalQ,
        language: activeQuiz.language || 'en',
        quiz_data: {
          title: quizData.title || 'Timed Mock Test',
          subject: activeQuiz.subject || 'General',
          percentage: pct,
          answers,
          submittedAt: new Date().toISOString(),
        } as any,
      });

      if (error) throw error;

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['student-quizzes', studentData.id] }),
        queryClient.invalidateQueries({ queryKey: ['student-marks', studentData.id] }),
        queryClient.invalidateQueries({ queryKey: ['student-leaderboard'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-quizzes-data'] }),
      ]);

      toast({
        title: 'Score Saved',
        description: `Recorded ${correctCount}/${totalQ} (${pct}%) in your academic report.`,
      });
    } catch (err) {
      toast({
        title: 'Could Not Save Score',
        description: err instanceof Error ? err.message : 'Please inform your teacher.',
        variant: 'destructive',
      });
    } finally {
      setSavingScore(false);
    }
  };

  useEffect(() => {
    if (!activeQuiz || activeQuiz.content_type !== 'mock_test' || submitted) return;
    if (secondsLeft <= 0) {
      void finalizeMockTest();
      return;
    }

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuiz, secondsLeft, submitted]);

  const openQuiz = (quiz: any) => {
    submitGuardRef.current = false;
    setActiveQuiz(quiz);
    setCurrentQ(0);

    if (quiz.content_type === 'mock_test') {
      const quizData = (quiz.data || {}) as {
        durationMinutes?: number;
        maxAttempts?: number;
      };
      const maxAttempts = Number(quizData.maxAttempts ?? 1);
      const pastAttempts = attemptsByQuiz[quiz.id] || [];

      if (maxAttempts > 0 && pastAttempts.length >= maxAttempts) {
        const latest = pastAttempts[0];
        const savedAnswers =
          latest?.quiz_data?.answers && typeof latest.quiz_data.answers === 'object'
            ? (latest.quiz_data.answers as Record<number, number>)
            : {};
        setAnswers(savedAnswers);
        setSubmitted(true);
        setSecondsLeft(0);
        return;
      }

      setAnswers({});
      setSubmitted(false);
      const mins = Number(quizData.durationMinutes) || 15;
      setSecondsLeft(mins * 60);
    } else {
      setAnswers({});
      setSubmitted(false);
    }
  };

  if (activeQuiz && activeQuiz.content_type === 'mock_test') {
    const quizData = (activeQuiz.data || {}) as {
      title?: string;
      maxAttempts?: number;
      questions?: MockQuestion[];
    };
    const questions: MockQuestion[] = Array.isArray(quizData.questions) ? quizData.questions : [];
    const totalQ = questions.length;
    const pastAttempts = attemptsByQuiz[activeQuiz.id] || [];
    const maxAttempts = Number(quizData.maxAttempts ?? 1);
    const isLocked = maxAttempts > 0 && pastAttempts.length >= maxAttempts;

    const correctCount = questions.reduce(
      (acc, q, idx) => (answers[idx] === q.correctAnswer ? acc + 1 : acc),
      0
    );
    const pct = totalQ > 0 ? Math.round((correctCount / totalQ) * 100) : 0;

    return (
      <div className="space-y-5 animate-in">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveQuiz(null)}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Exit Test
          </Button>

          <div className="flex items-center gap-2">
            <Badge variant="success" className="uppercase text-xs">
              {activeQuiz.subject}
            </Badge>
            {!submitted && (
              <div
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-numeric text-xs font-bold border ${
                  secondsLeft <= 60
                    ? 'bg-destructive-container text-destructive-on-container border-destructive/30 animate-pulse'
                    : 'bg-surface-container-low text-on-surface border-outline-variant'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {formatTimer(secondsLeft)}
              </div>
            )}
          </div>
        </div>

        {submitted ? (
          <div className="space-y-4">
            <Card className="p-6 border-primary/40">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-primary">
                      {savingScore ? 'Saving Result…' : 'Recorded Mock Test Result'}
                    </p>
                    {isLocked && (
                      <Badge variant="outline" className="text-[10px] gap-1">
                        <Lock className="h-3 w-3" /> Attempt Complete
                      </Badge>
                    )}
                  </div>
                  <h2 className="font-headline text-2xl font-bold text-on-surface mt-0.5">
                    {quizData.title}
                  </h2>
                  <p className="text-sm text-on-surface-variant mt-1">
                    You scored {correctCount} out of {totalQ} questions correctly.
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-numeric text-3xl font-bold text-primary">{pct}%</p>
                    <p className="text-xs text-on-surface-variant font-numeric">
                      {correctCount}/{totalQ} Score
                    </p>
                  </div>
                  {!isLocked && maxAttempts === 0 && (
                    <Button onClick={() => openQuiz(activeQuiz)} variant="outline" className="gap-1.5">
                      <RotateCcw className="h-4 w-4" />
                      Retry
                    </Button>
                  )}
                </div>
              </div>
            </Card>

            <div className="space-y-3">
              {questions.map((q, idx) => {
                const picked = answers[idx];
                const isCorrect = picked === q.correctAnswer;
                return (
                  <Card key={idx} className="p-4 sm:p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-semibold text-sm sm:text-base text-on-surface">
                        <span className="font-numeric text-primary mr-2">Q{idx + 1}.</span>
                        {q.question}
                      </p>
                      {isCorrect ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="h-5 w-5 text-destructive shrink-0" />
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => {
                        const isRightOpt = optIdx === q.correctAnswer;
                        const isPicked = optIdx === picked;
                        let cls = 'border-outline-variant bg-surface-container-low text-on-surface-variant';
                        if (isRightOpt) {
                          cls = 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold';
                        } else if (isPicked && !isRightOpt) {
                          cls = 'border-destructive bg-destructive-container text-destructive-on-container';
                        }
                        return (
                          <div key={optIdx} className={`px-3 py-2 rounded-lg border text-xs sm:text-sm ${cls}`}>
                            <span className="font-bold mr-1.5">{String.fromCharCode(65 + optIdx)}.</span>
                            {opt}
                          </div>
                        );
                      })}
                    </div>

                    {q.explanation && (
                      <p className="text-xs text-on-surface-variant bg-surface-container-low border border-outline-variant rounded-lg p-2.5">
                        <span className="font-bold text-on-surface">Explanation: </span>
                        {q.explanation}
                      </p>
                    )}
                  </Card>
                );
              })}
            </div>
          </div>
        ) : totalQ === 0 ? (
          <Card className="p-10 text-center text-sm text-on-surface-variant">
            No questions configured in this mock test yet.
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
            <Card className="lg:col-span-3">
              <CardHeader className="border-b border-outline-variant pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{quizData.title}</CardTitle>
                  <span className="text-xs font-numeric font-bold text-on-surface-variant">
                    Question {currentQ + 1} / {totalQ}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="p-5 sm:p-6 space-y-5">
                <p className="text-base sm:text-lg font-semibold text-on-surface leading-relaxed">
                  {questions[currentQ].question}
                </p>

                <div className="space-y-2.5">
                  {questions[currentQ].options.map((opt, optIdx) => {
                    const selected = answers[currentQ] === optIdx;
                    return (
                      <button
                        type="button"
                        key={optIdx}
                        onClick={() => setAnswers((prev) => ({ ...prev, [currentQ]: optIdx }))}
                        className={`w-full text-left px-4 py-3 rounded-xl border transition-colors text-sm sm:text-base flex items-center gap-3 ${
                          selected
                            ? 'border-primary bg-primary-container/15 text-on-surface font-semibold'
                            : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:border-primary/60 hover:text-on-surface'
                        }`}
                      >
                        <span
                          className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                            selected
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-surface-container-high text-on-surface-variant'
                          }`}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-outline-variant">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={currentQ === 0}
                    onClick={() => setCurrentQ((q) => Math.max(0, q - 1))}
                    className="gap-1.5"
                  >
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </Button>

                  {currentQ < totalQ - 1 ? (
                    <Button
                      type="button"
                      onClick={() => setCurrentQ((q) => Math.min(totalQ - 1, q + 1))}
                      className="gap-1.5"
                    >
                      Next <ChevronRight className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      disabled={savingScore}
                      onClick={() => void finalizeMockTest()}
                      className="gap-1.5"
                    >
                      Submit Test <CheckCircle2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="p-4 h-fit space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Question Palette
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {questions.map((_, idx) => {
                  const isAnswered = answers[idx] !== undefined;
                  const isCurrent = idx === currentQ;
                  return (
                    <button
                      type="button"
                      key={idx}
                      onClick={() => setCurrentQ(idx)}
                      className={`h-8 rounded-lg text-xs font-numeric font-bold border transition-colors ${
                        isCurrent
                          ? 'border-primary bg-primary text-primary-foreground'
                          : isAnswered
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'border-outline-variant bg-surface-container-low text-on-surface-variant'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={savingScore}
                onClick={() => void finalizeMockTest()}
                className="w-full text-xs"
              >
                Finish & Submit
              </Button>
            </Card>
          </div>
        )}
      </div>
    );
  }

  if (activeQuiz) {
    const embedUrl = getEmbedUrl((activeQuiz.data as { url?: string })?.url || '');
    return (
      <div className="space-y-4 animate-in">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveQuiz(null)}
            className="gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to quizzes
          </Button>
          <div className="flex-1 min-w-0">
            <h2 className="font-headline text-xl font-bold text-on-surface truncate">
              {(activeQuiz.data as { title?: string })?.title}
            </h2>
          </div>
          <a href={(activeQuiz.data as { url?: string })?.url} target="_blank" rel="noreferrer">
            <Button variant="outline" size="sm" className="shrink-0 gap-1.5">
              <ExternalLink className="w-4 h-4" /> Open
            </Button>
          </a>
        </div>

        <div
          className="rounded-[12px] overflow-hidden border border-outline-variant bg-surface-container-lowest dark:bg-surface-container h-[max(320px,calc(100svh-14rem))] sm:h-[calc(100svh-220px)]"
        >
          <iframe
            src={embedUrl}
            title={(activeQuiz.data as { title?: string })?.title}
            className="w-full h-full border-0"
            allow="autoplay"
          >
            Loading…
          </iframe>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-in">
      <div className="flex flex-col gap-1">
        <h2 className="font-display-md text-on-surface">Quizzes & Mock Tests</h2>
        <p className="text-sm text-on-surface-variant">
          Take timed practice tests (1 attempt per test by default) or open assigned quiz forms
        </p>
      </div>

      {loading ? (
        <BrandLoader size="sm" className="py-16" />
      ) : quizzes.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-16 border-dashed bg-surface-container-low">
          <ClipboardList className="w-10 h-10 mb-3 text-on-surface-variant opacity-50" />
          <p className="text-sm font-bold text-on-surface-variant">No quizzes assigned yet</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {quizzes.map((quiz) => {
            const quizData = (quiz.data || {}) as {
              title?: string;
              url?: string;
              durationMinutes?: number;
              maxAttempts?: number;
              questions?: MockQuestion[];
            };
            const isNativeTest = quiz.content_type === 'mock_test';
            const qCount = Array.isArray(quizData.questions) ? quizData.questions.length : 0;
            const mins = quizData.durationMinutes || 15;
            const maxAttempts = Number(quizData.maxAttempts ?? 1);
            const pastAttempts = attemptsByQuiz[quiz.id] || [];
            const latestAttempt = pastAttempts[0];
            const isCompleted = isNativeTest && maxAttempts > 0 && pastAttempts.length >= maxAttempts;

            return (
              <Card
                key={quiz.id}
                onClick={() => openQuiz(quiz)}
                className="cursor-pointer hover:border-primary transition-colors duration-100"
              >
                <CardContent className="p-5 flex items-start gap-4">
                  <div className="p-3 rounded-[10px] shrink-0 bg-primary-container/15 text-primary">
                    {isCompleted ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : isNativeTest ? (
                      <Clock className="w-5 h-5" />
                    ) : (
                      <ClipboardList className="w-5 h-5" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-base truncate text-on-surface">
                      {quizData.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <Badge variant="success" className="text-[10px] uppercase">
                        {quiz.subject}
                      </Badge>
                      {isNativeTest && (
                        <Badge variant="outline" className="text-[10px] font-numeric">
                          {mins}m · {qCount} Qs · {maxAttempts === 0 ? 'Unlimited' : `${maxAttempts} attempt`}
                        </Badge>
                      )}
                      {isCompleted && latestAttempt && (
                        <Badge variant="default" className="text-[10px] font-numeric gap-1">
                          <Lock className="w-3 h-3" />
                          Scored {latestAttempt.score}/{latestAttempt.total_questions}
                        </Badge>
                      )}
                      {quiz.target_class && (
                        <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-on-surface-variant">
                          <GraduationCap className="w-3 h-3" /> Class {quiz.target_class}
                        </span>
                      )}
                      {quiz.target_student_id && (
                        <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-tertiary">
                          <Users className="w-3 h-3" /> Personal
                        </span>
                      )}
                      {!quiz.target_class && !quiz.target_student_id && (
                        <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-on-surface-variant">
                          <Globe className="w-3 h-3" /> All students
                        </span>
                      )}
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 shrink-0 mt-1 text-on-surface-variant" />
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default StudentQuiz;
