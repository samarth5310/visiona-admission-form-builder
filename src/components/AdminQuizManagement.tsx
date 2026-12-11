import { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Plus,
  Trash2,
  ExternalLink,
  GraduationCap,
  Link as LinkIcon,
  Users,
  Search,
  Clock,
  Download,
  Upload,
  FileJson,
  BarChart3,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { downloadCsv } from '@/utils/csvExport';
import { saveBlobFile } from '@/utils/mobileDownload';

interface MockQuestion {
  question: string;
  options: [string, string, string, string];
  correctAnswer: number;
  explanation?: string;
}

const SAMPLE_MOCK_JSON = {
  title: 'Navodaya Mental Ability Mock #1',
  subject: 'Mental Ability',
  examType: 'navodaya',
  class: '5th',
  durationMinutes: 20,
  maxAttempts: 1,
  questions: [
    {
      question: 'Which number completes the series: 3, 6, 11, 18, 27, ?',
      options: ['36', '38', '39', '40'],
      correctAnswer: 1,
      explanation: 'Add consecutive odd numbers: +3, +5, +7, +9, +11 (27 + 11 = 38).',
    },
    {
      question: 'Find the odd one out: Apple, Mango, Carrot, Banana',
      options: ['Apple', 'Mango', 'Carrot', 'Banana'],
      correctAnswer: 2,
      explanation: 'Carrot is a root vegetable while the others are fruits.',
    },
  ],
};

const emptyQuestion = (): MockQuestion => ({
  question: '',
  options: ['', '', '', ''],
  correctAnswer: 0,
  explanation: '',
});

function normalizeCorrectAnswer(raw: unknown): number {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= 3) {
    return raw;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim().toUpperCase();
    if (trimmed === 'A') return 0;
    if (trimmed === 'B') return 1;
    if (trimmed === 'C') return 2;
    if (trimmed === 'D') return 3;
    const num = Number(trimmed);
    if (Number.isInteger(num) && num >= 0 && num <= 3) return num;
    if (Number.isInteger(num) && num >= 1 && num <= 4) return num - 1;
  }
  return 0;
}

function parseMockTestJson(rawText: string): {
  title?: string;
  subject?: string;
  examType?: string;
  class?: string;
  durationMinutes?: number;
  maxAttempts?: number;
  questions: MockQuestion[];
} {
  const parsed = JSON.parse(rawText);
  const rawQuestions = Array.isArray(parsed) ? parsed : parsed?.questions;

  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    throw new Error('JSON must include a non-empty "questions" array.');
  }

  const questions: MockQuestion[] = rawQuestions.map((item: any, idx: number) => {
    const qText = typeof item?.question === 'string' ? item.question.trim() : '';
    const opts = Array.isArray(item?.options) ? item.options.map((o: unknown) => String(o ?? '').trim()) : [];

    if (!qText) {
      throw new Error(`Question ${idx + 1} is missing "question" text.`);
    }
    if (opts.length !== 4 || opts.some((o: string) => !o)) {
      throw new Error(`Question ${idx + 1} must have exactly 4 non-empty options.`);
    }

    return {
      question: qText,
      options: [opts[0], opts[1], opts[2], opts[3]],
      correctAnswer: normalizeCorrectAnswer(item?.correctAnswer ?? item?.correct_answer),
      explanation: typeof item?.explanation === 'string' ? item.explanation.trim() : '',
    };
  });

  if (Array.isArray(parsed)) {
    return { questions };
  }

  return {
    title: typeof parsed.title === 'string' ? parsed.title.trim() : undefined,
    subject: typeof parsed.subject === 'string' ? parsed.subject.trim() : undefined,
    examType: typeof parsed.examType === 'string' ? parsed.examType.trim().toLowerCase() : undefined,
    class: parsed.class !== undefined && parsed.class !== null ? String(parsed.class).trim() : undefined,
    durationMinutes:
      typeof parsed.durationMinutes === 'number' && parsed.durationMinutes > 0
        ? Math.round(parsed.durationMinutes)
        : undefined,
    maxAttempts:
      typeof parsed.maxAttempts === 'number' && parsed.maxAttempts >= 0
        ? Math.round(parsed.maxAttempts)
        : undefined,
    questions,
  };
}

const AdminQuizManagement = () => {
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [students, setStudents] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [reportFilterTest, setReportFilterTest] = useState('all');

  const [quizType, setQuizType] = useState<'form_link' | 'mock_test'>('mock_test');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [subject, setSubject] = useState('');
  const [examType, setExamType] = useState('navodaya');
  const [durationMinutes, setDurationMinutes] = useState('15');
  const [maxAttempts, setMaxAttempts] = useState('1');
  const [targetClass, setTargetClass] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);
  const [questions, setQuestions] = useState<MockQuestion[]>([emptyQuestion()]);
  const [showSampleJson, setShowSampleJson] = useState(false);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: quizPayload, isLoading: loading, refetch: refetchQuizData } = useQuery({
    queryKey: ['admin-quizzes-data'],
    queryFn: async () => {
      const [quizzesRes, studentsRes, attemptsRes] = await Promise.all([
        supabase
          .from('exam_content')
          .select('*')
          .in('content_type', ['form_link', 'mock_test'])
          .order('created_at', { ascending: false }),
        supabase.from('applications').select('id, full_name, class').order('full_name'),
        supabase
          .from('student_quiz_results')
          .select('*')
          .order('created_at', { ascending: false }),
      ]);

      if (quizzesRes.error) throw quizzesRes.error;
      return {
        quizzes: quizzesRes.data || [],
        students: studentsRes.data || [],
        attempts: attemptsRes.data || [],
      };
    },
  });

  useEffect(() => {
    if (quizPayload) {
      setQuizzes(quizPayload.quizzes);
      setStudents(quizPayload.students);
      setAttempts(quizPayload.attempts);
    }
  }, [quizPayload]);

  const fetchQuizzes = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin-quizzes-data'] });
    await refetchQuizData();
  };

  const resetForm = () => {
    setTitle('');
    setUrl('');
    setSubject('');
    setDurationMinutes('15');
    setMaxAttempts('1');
    setTargetClass('');
    setSelectedStudent(null);
    setQuestions([emptyQuestion()]);
  };

  const publishMockTestPayload = async (params: {
    testTitle: string;
    testSubject: string;
    testExamType: string;
    testDuration: number;
    testMaxAttempts: number;
    testClass: string;
    testStudentId: string | null;
    testQuestions: MockQuestion[];
  }) => {
    const { error } = await supabase.from('exam_content').insert({
      exam_type: params.testExamType,
      content_type: 'mock_test',
      subject: params.testSubject,
      data: {
        title: params.testTitle,
        durationMinutes: params.testDuration,
        maxAttempts: params.testMaxAttempts,
        questions: params.testQuestions,
      } as any,
      target_class: params.testClass || null,
      target_student_id: params.testStudentId || null,
    });

    if (error) throw error;
    await fetchQuizzes();
  };

  const updateQuestionField = (idx: number, patch: Partial<MockQuestion>) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const updateQuestionOption = (qIdx: number, optIdx: number, value: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options] as [string, string, string, string];
        nextOpts[optIdx] = value;
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleDownloadSampleJson = () => {
    const blob = new Blob([JSON.stringify(SAMPLE_MOCK_JSON, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    void saveBlobFile(blob, 'visiona-mock-test-template.json');
  };

  const handleJsonUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const rawText = await file.text();
      const imported = parseMockTestJson(rawText);

      const finalTitle = imported.title || title.trim();
      const finalSubject = imported.subject || subject.trim();
      const finalExam = imported.examType || examType;
      const finalDuration = imported.durationMinutes ?? (Math.max(1, parseInt(durationMinutes, 10) || 15));
      const finalMaxAttempts =
        imported.maxAttempts !== undefined ? imported.maxAttempts : Math.max(0, parseInt(maxAttempts, 10) || 1);
      const finalClass = imported.class !== undefined ? imported.class : targetClass.trim();

      setQuizType('mock_test');
      if (imported.title) setTitle(imported.title);
      if (imported.subject) setSubject(imported.subject);
      if (imported.examType) setExamType(imported.examType);
      if (imported.class !== undefined) setTargetClass(imported.class);
      if (imported.durationMinutes) setDurationMinutes(String(imported.durationMinutes));
      if (imported.maxAttempts !== undefined) setMaxAttempts(String(imported.maxAttempts));
      setQuestions(imported.questions);

      if (finalTitle && finalSubject) {
        setSubmitting(true);
        await publishMockTestPayload({
          testTitle: finalTitle,
          testSubject: finalSubject,
          testExamType: finalExam,
          testDuration: finalDuration,
          testMaxAttempts: finalMaxAttempts,
          testClass: finalClass,
          testStudentId: selectedStudent,
          testQuestions: imported.questions,
        });
        resetForm();
        toast({
          title: 'Mock Test Created from JSON',
          description: `Published "${finalTitle}" with ${imported.questions.length} questions (${finalMaxAttempts === 1 ? '1 attempt' : `${finalMaxAttempts} attempts`}).`,
        });
      } else {
        toast({
          title: 'Questions Loaded from JSON',
          description: `Loaded ${imported.questions.length} questions. Fill Title and Subject, then click Publish quiz.`,
        });
      }
    } catch (err) {
      toast({
        title: 'Invalid JSON File',
        description: err instanceof Error ? err.message : 'Please use the example JSON format.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreate = async () => {
    if (!title.trim() || !subject.trim()) {
      toast({ title: 'Missing Fields', description: 'Please enter title and subject.', variant: 'destructive' });
      return;
    }

    if (quizType === 'form_link' && !url.trim()) {
      toast({ title: 'Missing URL', description: 'Please enter the Google Form URL.', variant: 'destructive' });
      return;
    }

    if (quizType === 'mock_test') {
      const hasValidQuestions =
        questions.length > 0 &&
        questions.every(
          (q) => q.question.trim().length > 0 && q.options.every((opt) => opt.trim().length > 0)
        );
      if (!hasValidQuestions) {
        toast({
          title: 'Incomplete Questions',
          description: 'Fill every question prompt and all 4 options before publishing.',
          variant: 'destructive',
        });
        return;
      }
    }

    try {
      setSubmitting(true);
      if (quizType === 'form_link') {
        const { error } = await supabase.from('exam_content').insert({
          exam_type: examType,
          content_type: 'form_link',
          subject: subject.trim(),
          data: { title: title.trim(), url: url.trim() } as any,
          target_class: targetClass.trim() || null,
          target_student_id: selectedStudent || null,
        });
        if (error) throw error;
        await fetchQuizzes();
      } else {
        await publishMockTestPayload({
          testTitle: title.trim(),
          testSubject: subject.trim(),
          testExamType: examType,
          testDuration: Math.max(1, parseInt(durationMinutes, 10) || 15),
          testMaxAttempts: Math.max(0, parseInt(maxAttempts, 10) ?? 1),
          testClass: targetClass.trim(),
          testStudentId: selectedStudent,
          testQuestions: questions,
        });
      }

      toast({ title: 'Success', description: 'Quiz published successfully' });
      resetForm();
    } catch {
      toast({ title: 'Error', description: 'Could not save quiz', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this quiz?')) return;

    try {
      const { error } = await supabase.from('exam_content').delete().eq('id', id);
      if (error) throw error;
      toast({ title: 'Deleted', description: 'Quiz removed successfully' });
      await fetchQuizzes();
    } catch {
      toast({ title: 'Error', description: 'Could not delete quiz', variant: 'destructive' });
    }
  };

  const filteredStudents = students.filter(
    (s) =>
      (s.full_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.class || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const mockTestsOnly = quizzes.filter((q) => q.content_type === 'mock_test');
  const filteredAttempts = attempts.filter(
    (a) => reportFilterTest === 'all' || a.content_id === reportFilterTest
  );
  const [sortMissedFirst, setSortMissedFirst] = useState(true);

  const reportSummary = useMemo(() => {
    if (filteredAttempts.length === 0) {
      return { avgPct: 0, bestPct: 0 };
    }
    const pcts = filteredAttempts.map((a) =>
      a.total_questions > 0 ? Math.round((a.score / a.total_questions) * 100) : 0
    );
    const avgPct = Math.round(pcts.reduce((sum, p) => sum + p, 0) / pcts.length);
    const bestPct = Math.max(...pcts);
    return { avgPct, bestPct };
  }, [filteredAttempts]);

  const questionAnalytics = useMemo(() => {
    if (reportFilterTest === 'all') return [];
    const targetQuiz = mockTestsOnly.find((q) => q.id === reportFilterTest);
    const quizQuestions: MockQuestion[] = Array.isArray(targetQuiz?.data?.questions)
      ? targetQuiz.data.questions
      : [];
    if (quizQuestions.length === 0 || filteredAttempts.length === 0) return [];

    const stats = quizQuestions.map((q, qIdx) => {
      let attempted = 0;
      let correct = 0;
      const wrongCounts: Record<number, number> = {};

      for (const att of filteredAttempts) {
        const answersMap = att.quiz_data?.answers;
        if (!answersMap || typeof answersMap !== 'object') continue;
        const chosen = (answersMap as Record<string, number>)[String(qIdx)] ?? (answersMap as Record<number, number>)[qIdx];
        if (typeof chosen !== 'number') continue;

        attempted += 1;
        if (chosen === q.correctAnswer) {
          correct += 1;
        } else {
          wrongCounts[chosen] = (wrongCounts[chosen] || 0) + 1;
        }
      }

      let topWrongIdx: number | null = null;
      let topWrongCount = 0;
      for (const [optIdxStr, count] of Object.entries(wrongCounts)) {
        if (count > topWrongCount) {
          topWrongCount = count;
          topWrongIdx = Number(optIdxStr);
        }
      }

      const accuracyPct = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
      return {
        qNumber: qIdx + 1,
        question: q.question,
        correctText: q.options?.[q.correctAnswer] ?? '',
        attempted,
        correct,
        accuracyPct,
        topWrongText: topWrongIdx !== null ? q.options?.[topWrongIdx] ?? '' : '',
        topWrongCount,
      };
    });

    return sortMissedFirst
      ? [...stats].sort((a, b) => a.accuracyPct - b.accuracyPct || a.qNumber - b.qNumber)
      : stats;
  }, [reportFilterTest, mockTestsOnly, filteredAttempts, sortMissedFirst]);

  return (
    <Tabs defaultValue="manage" className="space-y-5">
      <TabsList className="grid w-full max-w-md grid-cols-2">
        <TabsTrigger value="manage" className="gap-2">
          <Clock className="h-4 w-4" />
          Quizzes & Tests
        </TabsTrigger>
        <TabsTrigger value="reports" className="gap-2">
          <BarChart3 className="h-4 w-4" />
          Score Reports ({attempts.length})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="manage">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Creation Form */}
          <Card className="lg:col-span-1 p-5 sm:p-6 h-fit">
            <CardHeader className="px-0 pt-0 pb-4">
              <CardTitle className="flex items-center gap-2 text-xl">
                <Plus className="h-5 w-5 text-primary" />
                New quiz assignment
              </CardTitle>
            </CardHeader>

            <div className="space-y-4">
              {/* Format Toggle */}
              <div className="grid grid-cols-2 gap-1.5 rounded-[10px] border border-outline-variant bg-surface-container-low p-1">
                <Button
                  type="button"
                  size="sm"
                  variant={quizType === 'mock_test' ? 'default' : 'ghost'}
                  onClick={() => setQuizType('mock_test')}
                  className="text-xs h-8"
                >
                  Timed Mock Test
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={quizType === 'form_link' ? 'default' : 'ghost'}
                  onClick={() => setQuizType('form_link')}
                  className="text-xs h-8"
                >
                  Google Form
                </Button>
              </div>

              {quizType === 'mock_test' && (
                <div className="p-3.5 rounded-xl border border-outline-variant bg-surface-container-low space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-primary uppercase tracking-wider">
                      <FileJson className="h-4 w-4" />
                      JSON Bulk Import
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSampleJson((v) => !v)}
                      className="text-[11px] font-bold text-primary hover:underline"
                    >
                      {showSampleJson ? 'Hide Example' : 'Show Example'}
                    </button>
                  </div>

                  <p className="text-[11px] text-on-surface-variant leading-relaxed">
                    Download the sample JSON template, add your questions & options in the same format, then upload to create the test automatically.
                  </p>

                  {showSampleJson && (
                    <pre className="p-2.5 rounded-lg bg-surface-container-lowest dark:bg-surface-container border border-outline-variant text-[10px] font-mono text-on-surface overflow-x-auto max-h-48">
                      {JSON.stringify(SAMPLE_MOCK_JSON, null, 2)}
                    </pre>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleDownloadSampleJson}
                      className="h-8 text-xs gap-1.5"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Sample JSON
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => jsonInputRef.current?.click()}
                      disabled={submitting}
                      className="h-8 text-xs gap-1.5"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload JSON
                    </Button>
                    <input
                      ref={jsonInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleJsonUpload}
                      className="hidden"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Quiz title
                </label>
                <Input
                  placeholder="E.g. Navodaya Mental Ability #4"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              {quizType === 'form_link' ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    Google Form URL
                  </label>
                  <Input
                    placeholder="https://forms.gle/..."
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                      Exam Track
                    </label>
                    <Select value={examType} onValueChange={setExamType}>
                      <SelectTrigger className="text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="navodaya">Navodaya</SelectItem>
                        <SelectItem value="sainik">Sainik</SelectItem>
                        <SelectItem value="morarji">Morarji</SelectItem>
                        <SelectItem value="kittur">Kittur</SelectItem>
                        <SelectItem value="rms">RMS</SelectItem>
                        <SelectItem value="alvas">Alvas</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                      Minutes
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={180}
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(e.target.value)}
                      className="font-numeric text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                      Attempts
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={10}
                      value={maxAttempts}
                      onChange={(e) => setMaxAttempts(e.target.value)}
                      title="Default 1 attempt; 0 for unlimited"
                      className="font-numeric text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    Subject
                  </label>
                  <Input
                    placeholder="GK / Math"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    Class (optional)
                  </label>
                  <Input
                    placeholder="5th"
                    value={targetClass}
                    onChange={(e) => setTargetClass(e.target.value)}
                  />
                </div>
              </div>

              {quizType === 'mock_test' && (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                      MCQ Questions ({questions.length})
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
                      className="h-7 px-2.5 text-xs gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Q
                    </Button>
                  </div>

                  <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                    {questions.map((q, qIdx) => (
                      <div
                        key={qIdx}
                        className="p-3 rounded-xl border border-outline-variant bg-surface-container-low space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-primary">Question {qIdx + 1}</span>
                          {questions.length > 1 && (
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-6 w-6 text-destructive"
                              onClick={() =>
                                setQuestions((prev) => prev.filter((_, idx) => idx !== qIdx))
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                        <Textarea
                          rows={2}
                          placeholder="Enter question…"
                          value={q.question}
                          onChange={(e) => updateQuestionField(qIdx, { question: e.target.value })}
                          className="text-xs"
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          {q.options.map((opt, optIdx) => (
                            <div key={optIdx} className="flex items-center gap-1">
                              <input
                                type="radio"
                                name={`correct-${qIdx}`}
                                checked={q.correctAnswer === optIdx}
                                onChange={() => updateQuestionField(qIdx, { correctAnswer: optIdx })}
                                aria-label={`Mark option ${optIdx + 1} correct`}
                                className="accent-primary shrink-0"
                              />
                              <Input
                                placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                                value={opt}
                                onChange={(e) => updateQuestionOption(qIdx, optIdx, e.target.value)}
                                className="h-8 text-xs"
                              />
                            </div>
                          ))}
                        </div>
                        <Input
                          placeholder="Optional explanation shown after submit"
                          value={q.explanation || ''}
                          onChange={(e) => updateQuestionField(qIdx, { explanation: e.target.value })}
                          className="h-8 text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-1">
                <label className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Target student (optional)
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
                  <Input
                    placeholder="Search student…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 text-sm"
                  />
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                  {filteredStudents.map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => setSelectedStudent(selectedStudent === s.id ? null : s.id)}
                      className={`w-full text-left px-3 py-2 rounded-[8px] text-sm font-bold transition-colors border ${
                        selectedStudent === s.id
                          ? 'bg-primary-container/15 border-primary text-primary'
                          : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {s.full_name}
                      <span className="text-xs ml-2 opacity-75 font-normal">Class {s.class}</span>
                    </button>
                  ))}
                </div>
              </div>

              <Button
                onClick={handleCreate}
                disabled={submitting}
                size="lg"
                className="w-full mt-2"
              >
                {submitting ? 'Publishing quiz…' : 'Publish quiz'}
              </Button>
            </div>
          </Card>

          {/* Listing */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-xl font-bold text-on-surface">
                Live assignments
              </h2>
              <Badge variant="outline" className="font-numeric">
                {quizzes.length} total
              </Badge>
            </div>

            {loading ? (
              <Card className="p-12 text-center text-sm font-bold text-on-surface-variant">
                Loading quiz assignments…
              </Card>
            ) : quizzes.length === 0 ? (
              <Card className="p-12 text-center border-dashed">
                <p className="text-sm font-bold text-on-surface-variant">
                  No active quiz assignments yet
                </p>
              </Card>
            ) : (
              <div className="grid gap-3 xl:grid-cols-2">
                {quizzes.map((quiz) => {
                  const isNativeTest = quiz.content_type === 'mock_test';
                  const qCount = Array.isArray(quiz.data?.questions) ? quiz.data.questions.length : 0;
                  const mins = quiz.data?.durationMinutes || 15;
                  const allowedAttempts = quiz.data?.maxAttempts ?? 1;
                  const attemptCount = attempts.filter((a) => a.content_id === quiz.id).length;
                  const targetLabel = quiz.target_class
                    ? `Standard ${quiz.target_class}`
                    : quiz.target_student_id
                      ? 'Targeted student'
                      : 'All students';

                  return (
                    <div
                      key={quiz.id}
                      className="flex flex-col gap-2.5 rounded-[20px] border border-outline-variant/70 bg-surface-container-low/60 p-2.5"
                    >
                      <div className="flex flex-1 flex-col gap-3 rounded-[16px] border border-outline-variant bg-surface-container-lowest p-4 shadow-tactile">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-headline text-base font-bold leading-tight text-on-surface truncate" title={quiz.data?.title}>
                              {quiz.data?.title || 'Untitled quiz'}
                            </h3>
                            <p className="mt-0.5 text-meta text-on-surface-variant">Subject: {quiz.subject}</p>
                          </div>
                          <StatusBadge
                            status={isNativeTest ? 'active' : 'individual'}
                            tone={isNativeTest ? 'success' : 'info'}
                            label={isNativeTest ? 'In-app test' : 'Google Form'}
                            className="shrink-0"
                          />
                        </div>

                        <dl className="grid grid-cols-3 gap-x-3 gap-y-1.5 border-t border-dashed border-outline-variant pt-2.5 text-meta">
                          <div className="min-w-0">
                            <dt className="text-label uppercase tracking-wider text-on-surface-variant">
                              {isNativeTest ? 'Format' : 'Source'}
                            </dt>
                            <dd className="flex items-center gap-1 truncate text-on-surface">
                              {isNativeTest ? <Clock className="h-3 w-3 shrink-0" /> : <LinkIcon className="h-3 w-3 shrink-0" />}
                              <span className="truncate">
                                {isNativeTest ? `${mins}m · ${qCount} Qs · ${allowedAttempts === 0 ? '∞' : allowedAttempts} try` : 'Google Form'}
                              </span>
                            </dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-label uppercase tracking-wider text-on-surface-variant">Target</dt>
                            <dd className="flex items-center gap-1 truncate text-on-surface">
                              {quiz.target_student_id && !quiz.target_class
                                ? <Users className="h-3 w-3 shrink-0" />
                                : <GraduationCap className="h-3 w-3 shrink-0" />}
                              <span className="truncate">{targetLabel}</span>
                            </dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-label uppercase tracking-wider text-on-surface-variant">Submitted</dt>
                            <dd className="font-numeric truncate text-on-surface">
                              {isNativeTest ? `${attemptCount} ${attemptCount === 1 ? 'attempt' : 'attempts'}` : '—'}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!isNativeTest && quiz.data?.url && (
                          <a href={quiz.data.url} target="_blank" rel="noreferrer" className="flex-1">
                            <Button variant="outline" size="sm" className="w-full gap-1.5 text-meta">
                              <ExternalLink className="h-3.5 w-3.5" />
                              Open form
                            </Button>
                          </a>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(quiz.id)}
                          aria-label={`Delete ${quiz.data?.title || 'quiz'}`}
                          className="gap-1.5 text-meta text-destructive hover:bg-destructive-container/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </TabsContent>

      {/* Mock Test Score Reports Tab */}
      <TabsContent value="reports">
        <Card>
          <CardHeader className="border-b border-outline-variant bg-surface-container-low p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-lg">Mock Test Student Score Reports</CardTitle>
                <p className="text-xs sm:text-sm text-on-surface-variant mt-0.5">
                  Recorded attempts & scores automatically available for student academic reports
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <Select value={reportFilterTest} onValueChange={setReportFilterTest}>
                  <SelectTrigger className="w-full sm:w-56 h-9 text-xs">
                    <SelectValue placeholder="Filter by test" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Mock Tests</SelectItem>
                    {mockTestsOnly.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.data?.title || t.subject}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={filteredAttempts.length === 0}
                  className="h-9 gap-1.5"
                  onClick={() =>
                    downloadCsv(
                      `visiona-mock-reports-${new Date().toISOString().slice(0, 10)}`,
                      ['Student Name', 'Class', 'Mock Test', 'Subject', 'Attempt', 'Score', 'Total Questions', 'Percentage', 'Submitted On'],
                      filteredAttempts.map((a) => {
                        const student = students.find((s) => s.id === a.student_id);
                        const quiz = quizzes.find((q) => q.id === a.content_id);
                        const qTitle = a.quiz_data?.title || quiz?.data?.title || 'Timed Mock Test';
                        const qSub = a.quiz_data?.subject || quiz?.subject || a.exam_type;
                        const pct = a.total_questions > 0 ? Math.round((a.score / a.total_questions) * 100) : 0;
                        return [
                          student?.full_name || 'Student',
                          student?.class || '',
                          qTitle,
                          qSub,
                          a.attempt_number || 1,
                          a.score,
                          a.total_questions,
                          `${pct}%`,
                          new Date(a.created_at).toLocaleDateString('en-IN'),
                        ];
                      })
                    )
                  }
                >
                  <Download className="h-4 w-4" />
                  Export CSV
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0 sm:p-6 space-y-6">
            {filteredAttempts.length > 0 && (
              <div className="grid grid-cols-3 gap-3 px-4 pt-4 sm:px-0 sm:pt-0">
                <div className="p-3 rounded-[10px] border border-outline-variant bg-surface-container-low">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Attempts</p>
                  <p className="font-numeric text-xl font-bold text-on-surface mt-0.5">{filteredAttempts.length}</p>
                </div>
                <div className="p-3 rounded-[10px] border border-outline-variant bg-surface-container-low">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Class Avg</p>
                  <p className="font-numeric text-xl font-bold text-primary mt-0.5">{reportSummary.avgPct}%</p>
                </div>
                <div className="p-3 rounded-[10px] border border-outline-variant bg-surface-container-low">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Top Score</p>
                  <p className="font-numeric text-xl font-bold text-success mt-0.5">{reportSummary.bestPct}%</p>
                </div>
              </div>
            )}

            {reportFilterTest === 'all' && filteredAttempts.length > 0 && (
              <p className="text-xs text-on-surface-variant px-4 sm:px-0">
                Tip: Select a specific Mock Test above to view <strong>Question-Wise Accuracy</strong> and most missed questions.
              </p>
            )}

            {questionAnalytics.length > 0 && (
              <div className="mx-4 sm:mx-0 p-4 rounded-[12px] border border-outline-variant bg-surface-container-low space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-on-surface">
                      Question-Wise Analytics
                    </h3>
                    <p className="text-xs text-on-surface-variant">
                      Spot which questions need class revision based on student answers
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSortMissedFirst((prev) => !prev)}
                    className="h-8 text-xs w-fit"
                  >
                    {sortMissedFirst ? 'Sorted: Most Missed First' : 'Sorted: Question Order'}
                  </Button>
                </div>

                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {questionAnalytics.map((item) => (
                    <div
                      key={item.qNumber}
                      className="p-3 rounded-[10px] border border-outline-variant bg-surface-container-lowest space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-on-surface">
                          <span className="font-numeric text-primary mr-1.5">Q{item.qNumber}.</span>
                          {item.question}
                        </p>
                        <Badge
                          variant={
                            item.accuracyPct >= 75
                              ? 'success'
                              : item.accuracyPct >= 40
                                ? 'warning'
                                : 'destructive'
                          }
                          className="font-numeric text-[11px] shrink-0"
                        >
                          {item.correct}/{item.attempted} ({item.accuracyPct}%)
                        </Badge>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            item.accuracyPct >= 75
                              ? 'bg-success'
                              : item.accuracyPct >= 40
                                ? 'bg-warning'
                                : 'bg-destructive'
                          }`}
                          style={{ width: `${item.accuracyPct}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-variant">
                        <span>
                          Correct: <strong className="text-on-surface">{item.correctText}</strong>
                        </span>
                        {item.topWrongText && (
                          <span className="text-destructive">
                            Common mistake: {item.topWrongText} ({item.topWrongCount}×)
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {filteredAttempts.length === 0 ? (
              <div className="text-center py-12 text-sm text-on-surface-variant">
                No mock test attempts recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Mock Test</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead>Attempt</TableHead>
                      <TableHead>Score</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAttempts.map((a) => {
                      const student = students.find((s) => s.id === a.student_id);
                      const quiz = quizzes.find((q) => q.id === a.content_id);
                      const qTitle = a.quiz_data?.title || quiz?.data?.title || 'Timed Mock Test';
                      const qSub = a.quiz_data?.subject || quiz?.subject || a.exam_type;
                      const pct = a.total_questions > 0 ? Math.round((a.score / a.total_questions) * 100) : 0;

                      return (
                        <TableRow key={a.id}>
                          <TableCell className="font-medium text-on-surface">
                            {student?.full_name || 'Unknown Student'}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {student?.class || '—'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-on-surface">{qTitle}</TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-xs">
                              {qSub}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-numeric text-on-surface-variant">
                            #{a.attempt_number || 1}
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={`font-numeric text-success-foreground ${
                                pct >= 80
                                  ? 'bg-success'
                                  : pct >= 50
                                  ? 'bg-primary'
                                  : 'bg-destructive text-destructive-foreground'
                              }`}
                            >
                              {a.score}/{a.total_questions} ({pct}%)
                            </Badge>
                          </TableCell>
                          <TableCell className="font-numeric text-xs text-on-surface-variant">
                            {new Date(a.created_at).toLocaleDateString('en-IN')}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
};

export default AdminQuizManagement;
