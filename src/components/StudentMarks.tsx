import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { GraduationCap, TrendingUp, TrendingDown, Minus, BarChart3, Calendar, AlertCircle, Download } from 'lucide-react';
import { Button } from "@/components/ui/button";
import type { StudentMark } from '@/types/marks';
import { safeStorage } from '@/utils/safeStorage';
import { downloadReportCardPdf } from '@/utils/reportCardPdf';
import BrandLoader from './BrandLoader';

const StudentMarks = () => {
  const queryClient = useQueryClient();
  const studentStr = safeStorage.getItem('visiona_student_data');
  const studentId: string | undefined = studentStr ? (() => { try { return JSON.parse(studentStr)?.id; } catch { return undefined; } })() : undefined;

  const { data: marks = [], isLoading: loading, error: queryError } = useQuery({
    queryKey: ['student-marks', studentId],
    enabled: Boolean(studentId),
    queryFn: async (): Promise<StudentMark[]> => {
      const [marksRes, quizRes] = await Promise.all([
        supabase
          .from('student_marks')
          .select('*')
          .eq('student_id', studentId!)
          .order('test_date', { ascending: false }),
        supabase
          .from('student_quiz_results')
          .select('id, attempt_number, exam_type, score, total_questions, quiz_data, created_at')
          .eq('student_id', studentId!)
          .order('created_at', { ascending: false }),
      ]);

      if (marksRes.error) throw marksRes.error;
      const baseMarks: StudentMark[] = marksRes.data || [];

      const existingKeys = new Set(
        baseMarks.map((m) => `${m.test_name.toLowerCase()}|${m.subject.toLowerCase()}|${m.total_marks}`)
      );

      const quizDerivedMarks: StudentMark[] = [];
      (quizRes.data || []).forEach((q: any) => {
        if (!q.total_questions || q.total_questions <= 0) return;
        const baseTitle = q.quiz_data?.title || 'Timed Mock Test';
        const attemptNum = q.attempt_number || 1;
        const syncedTestName = `${baseTitle} (Mock #${attemptNum})`;
        const subjectName = q.quiz_data?.subject || q.exam_type || 'Practice Test';
        const dedupeKey = `${syncedTestName.toLowerCase()}|${subjectName.toLowerCase()}|${q.total_questions}`;
        if (existingKeys.has(dedupeKey)) return;

        quizDerivedMarks.push({
          id: `quiz-${q.id}`,
          student_id: studentId!,
          test_name: syncedTestName,
          subject: subjectName,
          marks_obtained: q.score,
          total_marks: q.total_questions,
          test_date: (q.created_at || new Date().toISOString()).slice(0, 10),
          created_at: q.created_at,
          updated_at: q.created_at || null,
        });
      });

      return [...baseMarks, ...quizDerivedMarks].sort(
        (a, b) => new Date(b.test_date).getTime() - new Date(a.test_date).getTime()
      );
    },
  });

  const error = queryError ? 'Failed to load marks' : null;

  useEffect(() => {
    let mounted = true;
    const channelId = Math.random().toString(36).substring(7);
    const channel = supabase
      .channel(`student-marks-changes-${channelId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'student_marks' },
        () => {
          if (mounted) void queryClient.invalidateQueries({ queryKey: ['student-marks', studentId] });
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [queryClient, studentId]);

  const getPercentage = (obtained: number, total: number) => {
    return ((obtained / total) * 100).toFixed(1);
  };

  const getGrade = (percentage: number) => {
    if (percentage >= 90) return 'A+';
    if (percentage >= 80) return 'A';
    if (percentage >= 70) return 'B+';
    if (percentage >= 60) return 'B';
    if (percentage >= 50) return 'C+';
    if (percentage >= 40) return 'C';
    return 'F';
  };

  const getTrendIcon = (marks: StudentMark[], index: number) => {
    // Check if next item exists
    if (!marks[index + 1]) return <Minus className="h-4 w-4 text-on-surface-variant" />;

    const currentMark = marks[index];
    const prevMark = marks[index + 1];

    // Avoid division by zero
    if (currentMark.total_marks === 0 || prevMark.total_marks === 0)
      return <Minus className="h-4 w-4 text-on-surface-variant" />;

    const current = (currentMark.marks_obtained / currentMark.total_marks) * 100;
    const previous = (prevMark.marks_obtained / prevMark.total_marks) * 100;

    if (current > previous) return <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
    if (current < previous) return <TrendingDown className="h-4 w-4 text-destructive" />;
    return <Minus className="h-4 w-4 text-on-surface-variant" />;
  };

  const groupMarksBySubject = () => {
    const grouped: { [key: string]: StudentMark[] } = {};
    marks.forEach(mark => {
      if (!grouped[mark.subject]) {
        grouped[mark.subject] = [];
      }
      grouped[mark.subject].push(mark);
    });
    return grouped;
  };

  if (loading) {
    return <BrandLoader size="sm" className="py-12" />;
  }

  if (error) {
    return (
      <Card className="border-dashed bg-surface-container-low">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <div className="p-4 rounded-full bg-destructive-container text-destructive-on-container mb-4">
            <AlertCircle className="h-7 w-7" />
          </div>
          <h3 className="font-headline text-xl font-bold text-on-surface">Error loading marks</h3>
          <p className="text-sm text-on-surface-variant text-center max-w-sm mt-2">
            {error}. Please try refreshing the page.
          </p>
        </CardContent>
      </Card>
    );
  }

  const groupedMarks = groupMarksBySubject();
  const validMarks = marks.filter((m) => m.total_marks > 0);
  const overallObtained = validMarks.reduce((s, m) => s + m.marks_obtained, 0);
  const overallTotal = validMarks.reduce((s, m) => s + m.total_marks, 0);
  const overallPct = overallTotal > 0 ? ((overallObtained / overallTotal) * 100).toFixed(1) : '0.0';
  const bestPct =
    validMarks.length > 0
      ? Math.max(...validMarks.map((m) => (m.marks_obtained / m.total_marks) * 100)).toFixed(1)
      : '0.0';
  const topSubject =
    Object.entries(groupedMarks)
      .map(([subject, list]) => {
        const obt = list.reduce((s, m) => s + m.marks_obtained, 0);
        const tot = list.reduce((s, m) => s + m.total_marks, 0);
        return { subject, pct: tot > 0 ? (obt / tot) * 100 : 0 };
      })
      .sort((a, b) => b.pct - a.pct)[0]?.subject || '—';

  const parsedStudent = studentStr
    ? (() => {
        try {
          return JSON.parse(studentStr);
        } catch {
          return null;
        }
      })()
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display-md text-on-surface">Academic Performance</h2>
          <p className="text-sm text-on-surface-variant">Track your test results and subject averages</p>
        </div>
        {marks.length > 0 && parsedStudent && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              void downloadReportCardPdf(
                {
                  id: parsedStudent.id,
                  full_name: parsedStudent.full_name || 'Student',
                  admission_number: parsedStudent.admission_number,
                  class: parsedStudent.class,
                  father_name: parsedStudent.father_name,
                  contact_number: parsedStudent.contact_number,
                },
                marks
              )
            }
            className="gap-2 w-full sm:w-auto"
          >
            <Download className="h-4 w-4 text-primary" />
            Report Card PDF
          </Button>
        )}
      </div>

      {marks.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Tests Taken</p>
            <p className="font-numeric text-2xl font-bold text-on-surface mt-1">{marks.length}</p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Overall Average</p>
            <p className="font-numeric text-2xl font-bold text-primary mt-1">{overallPct}%</p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Best Score</p>
            <p className="font-numeric text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{bestPct}%</p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Top Subject</p>
            <p className="text-xl font-bold text-on-surface truncate mt-1">{topSubject}</p>
          </Card>
        </div>
      )}

      {marks.length === 0 ? (
        <Card className="border-dashed bg-surface-container-low">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="p-4 rounded-full bg-primary-container/15 text-primary mb-4">
              <BarChart3 className="h-7 w-7" />
            </div>
            <h3 className="font-headline text-xl font-bold text-on-surface">No marks available</h3>
            <p className="text-sm text-on-surface-variant text-center max-w-sm mt-2">
              Your test results will appear here once published.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Marks List */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Recent Test Results</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {marks.slice(0, 5).map((mark, index) => {
                const percentage = parseFloat(getPercentage(mark.marks_obtained, mark.total_marks));
                return (
                  <div key={mark.id} className="flex items-center justify-between p-4 rounded-[10px] border border-outline-variant bg-surface-container-low">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className={`p-2.5 rounded-[10px] shrink-0 ${percentage >= 75 ? 'bg-success-container text-success-on-container' : 'bg-warning-container text-warning-on-container'}`}>
                        <GraduationCap className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-sm sm:text-base text-on-surface truncate">{mark.test_name}</h4>
                        <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                          <span>{mark.subject}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1 font-numeric">
                            <Calendar className="h-3 w-3" />
                            {new Date(mark.test_date).toLocaleDateString('en-IN')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="flex items-center justify-end gap-2 mb-1">
                        <span className="font-numeric font-bold text-base sm:text-lg text-on-surface">
                          {mark.marks_obtained}/{mark.total_marks}
                        </span>
                        {getTrendIcon(marks, index)}
                      </div>
                      <Badge variant={percentage >= 75 ? 'success' : percentage >= 50 ? 'warning' : 'destructive'}>
                        Grade {getGrade(percentage)}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Subject Performance Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Subject Performance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {Object.entries(groupedMarks).map(([subject, subjectMarks]) => {
                const totalObtained = subjectMarks.reduce((sum, mark) => sum + mark.marks_obtained, 0);
                const totalMaximum = subjectMarks.reduce((sum, mark) => sum + mark.total_marks, 0);
                const averagePercentage = ((totalObtained / totalMaximum) * 100).toFixed(1);

                return (
                  <div key={subject}>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="font-bold text-sm text-on-surface">{subject}</span>
                      <span className="font-numeric text-sm font-bold text-primary">{averagePercentage}%</span>
                    </div>
                    <div className="h-2 bg-surface-container-highest rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${Math.min(parseFloat(averagePercentage), 100)}%` }}
                      />
                    </div>
                    <p className="font-numeric text-xs text-on-surface-variant mt-1 text-right">
                      {subjectMarks.length} tests taken
                    </p>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default StudentMarks;
