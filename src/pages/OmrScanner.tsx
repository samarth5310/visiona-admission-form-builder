import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  ScanLine,
  Camera,
  Upload,
  Download,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Save,
  Trash2,
  RefreshCw,
  VideoOff,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { OMR_OPTIONS, OmrOption, OmrQuestionCount } from '@/utils/omrLayout';
import { downloadOmrSheetPdf } from '@/utils/omrSheetPdf';
import { OmrScanResult, parseAnswerKeyInput, scanOmrImage } from '@/utils/omrScanner';

const SUBJECTS = [
  'Combined / Full Test',
  'Mathematics',
  'Mental Ability',
  'Language / Kannada',
  'English',
  'Science',
  'General Knowledge',
] as const;

const OmrScanner = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Test & Answer Key State
  const [selectedTestId, setSelectedTestId] = useState<string>('new');
  const [testName, setTestName] = useState('');
  const [subject, setSubject] = useState<string>('Combined / Full Test');
  const [totalQuestions, setTotalQuestions] = useState<OmrQuestionCount>(25);
  const [marksPerQuestion, setMarksPerQuestion] = useState<string>('1');
  const [negativeMarks, setNegativeMarks] = useState<string>('0');
  const [answerKeyRaw, setAnswerKeyRaw] = useState('');
  const [savingTest, setSavingTest] = useState(false);

  // Student Selection
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');

  // Camera & Scan State
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<OmrScanResult | null>(null);
  const [finalAnswers, setFinalAnswers] = useState<(OmrOption | null)[]>([]);
  const [savingMarks, setSavingMarks] = useState(false);

  const { data: savedTests = [] } = useQuery({
    queryKey: ['omr-tests'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('omr_tests')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) return [];
      return data || [];
    },
  });

  const { data: students = [] } = useQuery({
    queryKey: ['omr-students'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('applications')
        .select('id, full_name, admission_number, class')
        .order('full_name');
      if (error) return [];
      return data || [];
    },
  });

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        (s.admission_number || '').toLowerCase().includes(q) ||
        s.class.toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  const parsedKey = useMemo(
    () => parseAnswerKeyInput(answerKeyRaw, totalQuestions),
    [answerKeyRaw, totalQuestions]
  );

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const handleSelectSavedTest = (id: string) => {
    setSelectedTestId(id);
    if (id === 'new') return;
    const found = savedTests.find((t) => t.id === id);
    if (!found) return;

    setTestName(found.test_name);
    setSubject(found.subject);
    const qCount = (found.total_questions === 50 || found.total_questions === 100
      ? found.total_questions
      : 25) as OmrQuestionCount;
    setTotalQuestions(qCount);
    setMarksPerQuestion(String(found.marks_per_question ?? 1));
    setNegativeMarks(String(found.negative_marks ?? 0));

    const keyArr = Array.isArray(found.answer_key) ? (found.answer_key as string[]) : [];
    setAnswerKeyRaw(keyArr.map((opt, idx) => `${idx + 1}:${opt}`).join(', '));
  };

  const handleLoadSampleKey = () => {
    const sample = Array.from({ length: totalQuestions }, (_, idx) => {
      const opt = OMR_OPTIONS[idx % 4];
      return `${idx + 1}:${opt}`;
    }).join(', ');
    setAnswerKeyRaw(sample);
  };

  const handleSaveTestKey = async () => {
    if (!testName.trim()) {
      toast({ title: 'Test name required', description: 'Enter a test name before saving.', variant: 'destructive' });
      return;
    }
    if (parsedKey.error || parsedKey.answers.length !== totalQuestions) {
      toast({
        title: 'Invalid answer key',
        description: parsedKey.error || `Provide ${totalQuestions} answers.`,
        variant: 'destructive',
      });
      return;
    }

    setSavingTest(true);
    try {
      const payload = {
        test_name: testName.trim(),
        subject,
        total_questions: totalQuestions,
        marks_per_question: parseFloat(marksPerQuestion) || 1,
        negative_marks: parseFloat(negativeMarks) || 0,
        answer_key: parsedKey.answers,
        created_by: user?.name || user?.email || 'Staff',
      };

      const { data, error } = await supabase
        .from('omr_tests')
        .insert(payload)
        .select('id')
        .single();

      if (error) throw error;

      toast({ title: 'OMR Answer Key Saved', description: `${testName} (${totalQuestions}Q) is ready for scanning.` });
      queryClient.invalidateQueries({ queryKey: ['omr-tests'] });
      if (data?.id) setSelectedTestId(data.id);
    } catch (err) {
      toast({
        title: 'Failed to save test key',
        description: err instanceof Error ? err.message : 'Ensure the omr_tests migration has been run.',
        variant: 'destructive',
      });
    } finally {
      setSavingTest(false);
    }
  };

  const handleDeleteSavedTest = async (id: string) => {
    try {
      const { error } = await supabase.from('omr_tests').delete().eq('id', id);
      if (error) throw error;
      if (selectedTestId === id) setSelectedTestId('new');
      queryClient.invalidateQueries({ queryKey: ['omr-tests'] });
      toast({ title: 'Test key deleted' });
    } catch (err) {
      toast({
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Could not delete test key.',
        variant: 'destructive',
      });
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera unavailable on this browser. Use "Take / Upload Photo" instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 1600 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 50);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `${err.message}. You can still use "Take / Upload Photo".`
          : 'Camera permission denied. Use "Take / Upload Photo".'
      );
      setCameraActive(false);
    }
  };

  const processCapturedDataUrl = async (dataUrl: string) => {
    setCapturedImage(dataUrl);
    setScanning(true);
    try {
      const result = await scanOmrImage(dataUrl, totalQuestions);
      setScanResult(result);
      setFinalAnswers(result.questions.map((q) => q.detected));
      toast({
        title: result.autoDetectedCorners ? 'OMR Sheet Scanned' : 'Sheet Scanned (Verify Alignment)',
        description: result.autoDetectedCorners
          ? 'All 4 corner markers detected. Review answers below and save.'
          : 'Could not lock all 4 corner squares cleanly. Check highlighted answers carefully.',
      });
    } catch (err) {
      toast({
        title: 'Scan failed',
        description: err instanceof Error ? err.message : 'Could not analyze OMR sheet.',
        variant: 'destructive',
      });
    } finally {
      setScanning(false);
    }
  };

  const handleCaptureFromCamera = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      toast({ title: 'Camera warming up', description: 'Wait a moment for video feed to start.', variant: 'destructive' });
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    stopCamera();
    void processCapturedDataUrl(dataUrl);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        stopCamera();
        void processCapturedDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const evaluation = useMemo(() => {
    if (parsedKey.answers.length !== totalQuestions || finalAnswers.length !== totalQuestions) {
      return null;
    }
    const perQ = Math.max(0.25, parseFloat(marksPerQuestion) || 1);
    const neg = Math.max(0, parseFloat(negativeMarks) || 0);

    let correct = 0;
    let wrong = 0;
    let blank = 0;

    for (let i = 0; i < totalQuestions; i += 1) {
      const studentOpt = finalAnswers[i];
      const keyOpt = parsedKey.answers[i];
      if (!studentOpt) {
        blank += 1;
      } else if (studentOpt === keyOpt) {
        correct += 1;
      } else {
        wrong += 1;
      }
    }

    const totalMarks = Number((totalQuestions * perQ).toFixed(2));
    const obtained = Math.max(0, Number((correct * perQ - wrong * neg).toFixed(2)));
    const percentage = totalMarks > 0 ? Math.round((obtained / totalMarks) * 100) : 0;

    return { correct, wrong, blank, totalMarks, obtained, percentage };
  }, [parsedKey.answers, finalAnswers, totalQuestions, marksPerQuestion, negativeMarks]);

  const handleOverrideAnswer = (index: number, option: OmrOption | null) => {
    setFinalAnswers((prev) => {
      const next = [...prev];
      next[index] = next[index] === option ? null : option;
      return next;
    });
  };

  const handleSaveMarks = async () => {
    if (!selectedStudentId) {
      toast({ title: 'Select student', description: 'Choose the student whose OMR sheet was scanned.', variant: 'destructive' });
      return;
    }
    if (!testName.trim()) {
      toast({ title: 'Test name required', description: 'Enter the test name before saving marks.', variant: 'destructive' });
      return;
    }
    if (!evaluation) {
      toast({ title: 'Scan & Answer Key required', description: 'Ensure both the valid answer key and scanned OMR sheet are loaded.', variant: 'destructive' });
      return;
    }

    setSavingMarks(true);
    try {
      const { error } = await supabase.from('student_marks').insert({
        student_id: selectedStudentId,
        subject,
        test_name: testName.trim(),
        test_date: new Date().toISOString().split('T')[0],
        marks_obtained: Math.round(evaluation.obtained),
        total_marks: Math.round(evaluation.totalMarks),
      });

      if (error) throw error;

      const studentObj = students.find((s) => s.id === selectedStudentId);
      toast({
        title: 'Marks Saved',
        description: `${studentObj?.full_name || 'Student'}: ${evaluation.obtained}/${evaluation.totalMarks} saved to Marks & Report Card.`,
      });
      queryClient.invalidateQueries({ queryKey: ['student-marks'] });

      // Reset scan for next student while keeping test & answer key intact!
      setCapturedImage(null);
      setScanResult(null);
      setFinalAnswers([]);
      setSelectedStudentId('');
    } catch (err) {
      toast({
        title: 'Failed to save marks',
        description: err instanceof Error ? err.message : 'Database insert error.',
        variant: 'destructive',
      });
    } finally {
      setSavingMarks(false);
    }
  };

  return (
    <div className="space-y-6 animate-in">
      {/* Header & Printable OMR Sheets */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-[12px] bg-primary-container/15 text-primary">
              <ScanLine className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display-md text-on-surface leading-tight">
                OMR Sheet Scanner
              </h1>
              <p className="text-sm text-on-surface-variant mt-0.5">
                Print Visiona OMR sheets, enter answer key, scan with camera, and save student marks directly.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {([25, 50, 100] as OmrQuestionCount[]).map((count) => (
              <Button
                key={count}
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => void downloadOmrSheetPdf({ totalQuestions: count, testName, subject })}
              >
                <Download className="h-3.5 w-3.5" />
                {count}Q OMR PDF
              </Button>
            ))}
          </div>
        </div>
      </Card>

      {/* Step 1: Test Details & Formatted Answer Key */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg">1. Test Setup & Answer Key</CardTitle>
            <p className="text-xs text-on-surface-variant">
              Enter test details once — reuse the saved key across your entire batch.
            </p>
          </div>
          {savedTests.length > 0 && (
            <div className="flex items-center gap-2 w-full sm:w-72">
              <Select value={selectedTestId} onValueChange={handleSelectSavedTest}>
                <SelectTrigger>
                  <SelectValue placeholder="Load saved test key…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="new">+ Create New Test Key</SelectItem>
                  {savedTests.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.test_name} ({t.total_questions}Q)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedTestId !== 'new' && (
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  onClick={() => void handleDeleteSavedTest(selectedTestId)}
                  title="Delete saved test key"
                  className="shrink-0 text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <Label htmlFor="omr-test-name" className="text-xs font-bold">Test Name</Label>
              <Input
                id="omr-test-name"
                placeholder="e.g. Navodaya Mock Test 4"
                value={testName}
                onChange={(e) => setTestName(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="omr-subject" className="text-xs font-bold">Subject</Label>
              <Select value={subject} onValueChange={setSubject}>
                <SelectTrigger id="omr-subject">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUBJECTS.map((subj) => (
                    <SelectItem key={subj} value={subj}>{subj}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="omr-q-count" className="text-xs font-bold">Questions</Label>
              <Select
                value={String(totalQuestions)}
                onValueChange={(v) => setTotalQuestions(Number(v) as OmrQuestionCount)}
              >
                <SelectTrigger id="omr-q-count">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="25">25 Questions</SelectItem>
                  <SelectItem value="50">50 Questions</SelectItem>
                  <SelectItem value="100">100 Questions</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="omr-marks" className="text-xs font-bold">+Marks</Label>
                <Input
                  id="omr-marks"
                  type="number"
                  step="0.25"
                  min="0.25"
                  value={marksPerQuestion}
                  onChange={(e) => setMarksPerQuestion(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="omr-neg" className="text-xs font-bold">-Neg</Label>
                <Input
                  id="omr-neg"
                  type="number"
                  step="0.25"
                  min="0"
                  value={negativeMarks}
                  onChange={(e) => setNegativeMarks(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="omr-answer-key" className="text-xs font-bold">
                Formatted Answer Key ({totalQuestions} answers)
              </Label>
              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={handleLoadSampleKey} className="h-7 text-xs">
                  Load sample key
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={savingTest}
                  onClick={() => void handleSaveTestKey()}
                  className="h-7 text-xs gap-1"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingTest ? 'Saving…' : 'Save key'}
                </Button>
              </div>
            </div>

            <Textarea
              id="omr-answer-key"
              rows={3}
              placeholder="Supports: 1:A, 2:B, 3:C, 4:D... OR plain string ABCDABCD..."
              value={answerKeyRaw}
              onChange={(e) => setAnswerKeyRaw(e.target.value)}
              className="font-numeric text-xs"
            />

            {answerKeyRaw.trim() && (
              <div className="flex items-center gap-2 text-xs">
                {parsedKey.error ? (
                  <span className="text-destructive font-medium flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {parsedKey.error}
                  </span>
                ) : (
                  <span className="text-success font-medium flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Valid {parsedKey.answers.length}-question key loaded.
                  </span>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Step 2: Select Student & Scan Physical OMR Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">2. Select Student & Capture OMR</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold">Student</Label>
              <Input
                placeholder="Search student by name, adm no, or class…"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
              />
              <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose student…" />
                </SelectTrigger>
                <SelectContent>
                  {filteredStudents.slice(0, 60).map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.full_name} • Class {s.class} ({s.admission_number})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Camera Controls */}
            <div className="flex flex-wrap gap-2">
              {!cameraActive ? (
                <Button type="button" onClick={() => void startCamera()} className="gap-2 flex-1">
                  <Camera className="h-4 w-4" />
                  Open Camera Scanner
                </Button>
              ) : (
                <Button type="button" variant="destructive" onClick={stopCamera} className="gap-2 flex-1">
                  <VideoOff className="h-4 w-4" />
                  Close Camera
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                className="gap-2 flex-1"
              >
                <Upload className="h-4 w-4" />
                Take / Upload Photo
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>

            {cameraError && (
              <p className="text-xs text-destructive bg-destructive/10 p-2.5 rounded-[8px]">
                {cameraError}
              </p>
            )}

            {/* Live Camera Viewfinder */}
            {cameraActive && (
              <div className="relative rounded-[12px] overflow-hidden border border-primary bg-black">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className="w-full max-h-[420px] object-contain"
                />
                {/* Alignment guide overlay */}
                <div className="pointer-events-none absolute inset-4 border-2 border-dashed border-white/80 rounded-[8px] flex flex-col justify-between p-2">
                  <div className="flex justify-between">
                    <span className="w-4 h-4 border-t-4 border-l-4 border-emerald-400" />
                    <span className="w-4 h-4 border-t-4 border-r-4 border-emerald-400" />
                  </div>
                  <p className="text-[11px] text-center text-white bg-black/60 rounded px-2 py-1 mx-auto">
                    Keep all 4 black corner squares visible & well-lit
                  </p>
                  <div className="flex justify-between">
                    <span className="w-4 h-4 border-b-4 border-l-4 border-emerald-400" />
                    <span className="w-4 h-4 border-b-4 border-r-4 border-emerald-400" />
                  </div>
                </div>
                <div className="p-3 bg-surface-container-lowest flex justify-center">
                  <Button type="button" onClick={handleCaptureFromCamera} className="gap-2 w-full sm:w-auto">
                    <ScanLine className="h-4 w-4" />
                    Capture & Grade OMR
                  </Button>
                </div>
              </div>
            )}

            {/* Scanned Image Preview with Visual Bubble Overlay */}
            {capturedImage && !cameraActive && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-on-surface-variant">
                    Scanned Sheet Preview
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={scanning}
                    onClick={() => void processCapturedDataUrl(capturedImage)}
                    className="h-7 text-xs gap-1"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
                    Re-scan
                  </Button>
                </div>

                <div className="relative rounded-[12px] overflow-hidden border border-outline-variant bg-black/5">
                  <img src={capturedImage} alt="Scanned OMR sheet" className="w-full h-auto block" />
                  {scanResult && (
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 w-full h-full"
                    >
                      {/* Detected 4 corner markers */}
                      {[
                        scanResult.corners.tl,
                        scanResult.corners.tr,
                        scanResult.corners.br,
                        scanResult.corners.bl,
                      ].map((pt, idx) => (
                        <circle
                          key={idx}
                          cx={pt.x * 100}
                          cy={pt.y * 100}
                          r="1.1"
                          fill="none"
                          stroke="#22c55e"
                          strokeWidth="0.45"
                        />
                      ))}

                      {/* Detected bubbles */}
                      {scanResult.questions.map((q, idx) => {
                        const selected = finalAnswers[idx];
                        if (!selected) return null;
                        const pt = q.bubblePoints[selected];
                        const keyOpt = parsedKey.answers[idx];
                        const strokeColor = q.ambiguous
                          ? '#eab308'
                          : keyOpt
                            ? selected === keyOpt
                              ? '#16a34a'
                              : '#dc2626'
                            : '#0284c7';
                        return (
                          <circle
                            key={q.questionNumber}
                            cx={pt.x * 100}
                            cy={pt.y * 100}
                            r="0.75"
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth="0.35"
                          />
                        );
                      })}
                    </svg>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Step 3: Score Summary, Tap-to-Verify Grid & Save Marks */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-lg">3. Verify & Save Marks</CardTitle>
              <p className="text-xs text-on-surface-variant">
                Tap any bubble below to manually override before saving.
              </p>
            </div>
            {evaluation && (
              <Badge variant="default" className="font-numeric text-sm px-3 py-1">
                {evaluation.obtained} / {evaluation.totalMarks} ({evaluation.percentage}%)
              </Badge>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            {evaluation && (
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="p-2.5 rounded-[10px] bg-success/10 border border-success/20">
                  <p className="text-[11px] font-bold uppercase text-success flex items-center justify-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                  </p>
                  <p className="font-numeric text-xl font-bold text-on-surface">{evaluation.correct}</p>
                </div>
                <div className="p-2.5 rounded-[10px] bg-destructive/10 border border-destructive/20">
                  <p className="text-[11px] font-bold uppercase text-destructive flex items-center justify-center gap-1">
                    <XCircle className="h-3.5 w-3.5" /> Wrong
                  </p>
                  <p className="font-numeric text-xl font-bold text-on-surface">{evaluation.wrong}</p>
                </div>
                <div className="p-2.5 rounded-[10px] bg-surface-container-low border border-outline-variant">
                  <p className="text-[11px] font-bold uppercase text-on-surface-variant">Blank</p>
                  <p className="font-numeric text-xl font-bold text-on-surface">{evaluation.blank}</p>
                </div>
              </div>
            )}

            {finalAnswers.length === 0 ? (
              <div className="p-8 text-center rounded-[12px] border border-dashed border-outline-variant text-sm text-on-surface-variant">
                Scan or upload a filled Visiona OMR sheet to inspect detected answers and calculate marks.
              </div>
            ) : (
              <div className="max-h-[380px] overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {finalAnswers.map((ans, idx) => {
                  const keyOpt = parsedKey.answers[idx];
                  const isAmbiguous = scanResult?.questions[idx]?.ambiguous;
                  const isCorrect = Boolean(ans && keyOpt && ans === keyOpt);
                  const isWrong = Boolean(ans && keyOpt && ans !== keyOpt);

                  return (
                    <div
                      key={idx}
                      className={`flex items-center justify-between gap-2 p-2 rounded-[8px] border text-xs ${
                        isAmbiguous
                          ? 'border-warning bg-warning/10'
                          : isCorrect
                            ? 'border-success/30 bg-success/5'
                            : isWrong
                              ? 'border-destructive/30 bg-destructive/5'
                              : 'border-outline-variant bg-surface-container-low'
                      }`}
                    >
                      <span className="font-numeric font-bold w-8 shrink-0">
                        Q{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        {OMR_OPTIONS.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleOverrideAnswer(idx, opt)}
                            className={`w-6 h-6 rounded-full font-bold text-[11px] transition-colors ${
                              ans === opt
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-surface border border-outline-variant text-on-surface-variant hover:border-primary'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      <span className="font-numeric text-[10px] text-on-surface-variant w-8 text-right shrink-0">
                        {keyOpt ? `Key:${keyOpt}` : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <Button
              type="button"
              size="lg"
              disabled={savingMarks || !evaluation || !selectedStudentId || !testName.trim()}
              onClick={() => void handleSaveMarks()}
              className="w-full gap-2"
            >
              <Save className="h-4 w-4" />
              {savingMarks ? 'Saving Marks…' : 'Save Marks to Student Record'}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default OmrScanner;
