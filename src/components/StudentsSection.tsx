import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Users, Phone, MessageCircle, ChevronLeft, ChevronRight, RefreshCw, Download, IdCard, FileCheck, Expand } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { StudentIdCard, RESIDENCY_LABELS } from './StudentIdCard';
import WhatsAppMessaging from './WhatsAppMessaging';
import BrandLoader from './BrandLoader';
import { resolveDocumentUrls } from '@/utils/r2Storage';
import { downloadCsv } from '@/utils/csvExport';
import { downloadStudentIdCardPdf, downloadAdmitCardPdf } from '@/utils/studentCardsPdf';
import { downloadReportCardPdf, ReportCardMarkEntry } from '@/utils/reportCardPdf';

interface Student {
  id: string;
  admission_number: string;
  admission_type?: string;
  residency_type?: 'residential' | 'non_residential' | null;
  full_name: string;
  date_of_birth: string;
  gender: string;
  class: string;
  contact_number: string;
  second_contact_number?: string;
  email: string;
  father_name: string;
  mother_name: string;
  current_school: string;
  category: string;
  city: string;
  state: string;
  created_at: string;
  student_photo?: string;
}

type DirectStudentForm = {
  fullName: string;
  dateOfBirth: string;
  mobileNumber: string;
  secondaryMobileNumber: string;
  studentClass: string;
  gender: string;
  fatherName: string;
  motherName: string;
  email: string;
  city: string;
  state: string;
  currentSchool: string;
};

const StudentsSection = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [standardFilter, setStandardFilter] = useState('all');
  const [residentialFilter, setResidentialFilter] = useState('all');
  const [sortFilter, setSortFilter] = useState<'recent' | 'az' | 'za' | 'adm_no'>('recent');
  const [loading, setLoading] = useState(true);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [residencyUpdatingId, setResidencyUpdatingId] = useState<string | null>(null);
  const [phonePickerStudent, setPhonePickerStudent] = useState<Student | null>(null);
  const [previewStudent, setPreviewStudent] = useState<Student | null>(null);
  const [phonePickerAction, setPhonePickerAction] = useState<'whatsapp' | 'call' | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isAddStudentOpen, setIsAddStudentOpen] = useState(false);
  const [addingStudent, setAddingStudent] = useState(false);
  const [newStudent, setNewStudent] = useState<DirectStudentForm>({
    fullName: '',
    dateOfBirth: '',
    mobileNumber: '',
    secondaryMobileNumber: '',
    studentClass: '',
    gender: 'Male',
    fatherName: '',
    motherName: '',
    email: '',
    city: '',
    state: '',
    currentSchool: ''
  });
  const isMobile = useIsMobile();
  const itemsPerPage = isMobile ? 8 : 9;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const {
    data: fetchedStudents = [],
    isLoading: queryLoading,
    refetch: refetchStudents,
  } = useQuery({
    queryKey: ['students-directory'],
    queryFn: async (): Promise<Student[]> => {
      const [appsResult, docsResult] = await Promise.all([
        supabase
          .from('applications')
          .select(
            'id, admission_number, admission_type, residency_type, full_name, date_of_birth, gender, class, contact_number, second_contact_number, email, father_name, mother_name, current_school, category, city, state, created_at'
          )
          .order('created_at', { ascending: false }),
        supabase
          .from('application_documents')
          .select('application_id, file_path')
          .eq('document_type', 'student_photo'),
      ]);

      if (appsResult.error) {
        throw new Error(`Failed to fetch applications: ${appsResult.error.message}`);
      }

      if (docsResult.error) {
        console.warn('Error fetching documents (non-critical):', docsResult.error);
      }

      const photoMap = new Map<string, string>();
      (docsResult.data || []).forEach((doc) => {
        photoMap.set(doc.application_id, doc.file_path);
      });

      const resolvedPhotoUrls = await resolveDocumentUrls(Array.from(photoMap.values()));

      return (appsResult.data || []).map((app) => {
        const filePath = photoMap.get(app.id);
        return {
          id: app.id,
          admission_number: app.admission_number || '',
          admission_type: app.admission_type || '',
          residency_type: (app.residency_type || 'non_residential') as 'residential' | 'non_residential',
          full_name: app.full_name || '',
          date_of_birth: app.date_of_birth || '',
          gender: app.gender || '',
          class: app.class || '',
          contact_number: app.contact_number || '',
          second_contact_number: app.second_contact_number || '',
          email: app.email || '',
          father_name: app.father_name || '',
          mother_name: app.mother_name || '',
          current_school: app.current_school || '',
          category: app.category || '',
          city: app.city || '',
          state: app.state || '',
          created_at: app.created_at || '',
          student_photo: filePath ? resolvedPhotoUrls[filePath] : undefined,
        };
      });
    },
  });

  useEffect(() => {
    setStudents(fetchedStudents);
    setFilteredStudents(fetchedStudents);
    setLoading(queryLoading);
  }, [fetchedStudents, queryLoading]);

  const fetchStudents = async () => {
    try {
      setLoading(true);
      await queryClient.invalidateQueries({ queryKey: ['students-directory'] });
      await refetchStudents();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to fetch students data.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const query = searchTerm.toLowerCase();

    const filtered = students.filter(student => {
      const matchesSearch =
        (student.full_name || '').toLowerCase().includes(query) ||
        (student.admission_number || '').toLowerCase().includes(query) ||
        (student.class || '').toLowerCase().includes(query);

      const matchesStandard = standardFilter === 'all' || (student.class || '').toLowerCase() === standardFilter.toLowerCase();

      const isResidential = student.residency_type === 'residential';
      const isNonResidential = student.residency_type === 'non_residential' || !student.residency_type;
      const matchesResidential =
        residentialFilter === 'all' ||
        (residentialFilter === 'residential' && isResidential) ||
        (residentialFilter === 'non_residential' && isNonResidential);

      return matchesSearch && matchesStandard && matchesResidential;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sortFilter === 'az') return (a.full_name || '').localeCompare(b.full_name || '');
      if (sortFilter === 'za') return (b.full_name || '').localeCompare(a.full_name || '');
      if (sortFilter === 'adm_no') {
        return (a.admission_number || '').localeCompare(b.admission_number || '', undefined, { numeric: true, sensitivity: 'base' });
      }
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });

    setFilteredStudents(sorted);
    setCurrentPage(1); // Reset to first page when filtering
  }, [searchTerm, standardFilter, residentialFilter, sortFilter, students]);

  useEffect(() => {
    // Keep pagination valid when layout switches between mobile and desktop.
    setCurrentPage(1);
  }, [itemsPerPage]);

  // Students fetched via React Query above

  const getStudentPhones = (student: Student) => {
    const values = [student.contact_number, student.second_contact_number]
      .flatMap((value) => String(value || '').split(/[;,/]/))
      .map((value) => value.trim().replace(/\D/g, ''))
      .filter((value) => /^[6-9]\d{9}$/.test(value));

    return [...new Set(values)];
  };

  const openPhonePicker = (student: Student, action: 'whatsapp' | 'call') => {
    const phones = getStudentPhones(student);

    if (phones.length <= 1) {
      if (action === 'whatsapp') {
        setSelectedStudent({ ...student, contact_number: phones[0] || student.contact_number });
        setShowWhatsAppModal(true);
      } else {
        const directPhone = phones[0] || student.contact_number;
        const cleaned = directPhone.replace(/\D/g, '');
        if (cleaned) {
          window.location.href = `tel:${cleaned}`;
        }
      }
      return;
    }

    setPhonePickerStudent(student);
    setPhonePickerAction(action);
  };

  const handlePhoneChoice = (phoneNumber: string) => {
    if (!phonePickerStudent || !phonePickerAction) return;

    if (phonePickerAction === 'whatsapp') {
      setSelectedStudent({ ...phonePickerStudent, contact_number: phoneNumber });
      setShowWhatsAppModal(true);
    } else {
      window.location.href = `tel:${phoneNumber}`;
    }

    setPhonePickerStudent(null);
    setPhonePickerAction(null);
  };

  const handleResidencyChange = async (studentId: string, residencyType: 'residential' | 'non_residential') => {
    try {
      setResidencyUpdatingId(studentId);

      const { error } = await supabase
        .from('applications')
        .update({ residency_type: residencyType })
        .eq('id', studentId);

      if (error) throw error;

      setStudents(prev => prev.map(student =>
        student.id === studentId ? { ...student, residency_type: residencyType } : student
      ));

      toast({
        title: 'Updated',
        description: `Student marked as ${RESIDENCY_LABELS[residencyType]}.`,
      });
    } catch (error: any) {
      console.error('Error updating residency type:', error);
      toast({
        title: 'Update failed',
        description: error?.message || 'Could not update residency status.',
        variant: 'destructive',
      });
    } finally {
      setResidencyUpdatingId(null);
    }
  };

  const handleCloseWhatsApp = () => {
    setShowWhatsAppModal(false);
    setSelectedStudent(null);
  };

  const handleDownloadStudentReportCard = async (student: Student) => {
    try {
      const [marksRes, quizRes] = await Promise.all([
        supabase
          .from('student_marks')
          .select('test_name, subject, marks_obtained, total_marks, test_date')
          .eq('student_id', student.id)
          .order('test_date', { ascending: false }),
        supabase
          .from('student_quiz_results')
          .select('attempt_number, exam_type, score, total_questions, quiz_data, created_at')
          .eq('student_id', student.id)
          .order('created_at', { ascending: false }),
      ]);

      const baseMarks: ReportCardMarkEntry[] = marksRes.data || [];
      const existingKeys = new Set(
        baseMarks.map((m) => `${m.test_name.toLowerCase()}|${m.subject.toLowerCase()}|${m.total_marks}`)
      );

      const mockEntries: ReportCardMarkEntry[] = [];
      (quizRes.data || []).forEach((q: any) => {
        if (!q.total_questions || q.total_questions <= 0) return;
        const baseTitle = q.quiz_data?.title || 'Timed Mock Test';
        const testName = `${baseTitle} (Mock #${q.attempt_number || 1})`;
        const subject = q.quiz_data?.subject || q.exam_type || 'Practice Test';
        const dedupeKey = `${testName.toLowerCase()}|${subject.toLowerCase()}|${q.total_questions}`;
        if (existingKeys.has(dedupeKey)) return;
        mockEntries.push({
          test_name: testName,
          subject,
          marks_obtained: q.score,
          total_marks: q.total_questions,
          test_date: (q.created_at || new Date().toISOString()).slice(0, 10),
        });
      });

      const combined = [...baseMarks, ...mockEntries].sort(
        (a, b) => new Date(b.test_date).getTime() - new Date(a.test_date).getTime()
      );

      await downloadReportCardPdf(student, combined);
    } catch {
      toast({
        title: 'Report Card Error',
        description: 'Could not generate report card PDF.',
        variant: 'destructive',
      });
    }
  };

  const resetNewStudentForm = () => {
    setNewStudent({
      fullName: '',
      dateOfBirth: '',
      mobileNumber: '',
      secondaryMobileNumber: '',
      studentClass: '',
      gender: 'Male',
      fatherName: '',
      motherName: '',
      email: '',
      city: '',
      state: '',
      currentSchool: ''
    });
  };

  const validateMobileNumber = (mobile: string) => /^[6-9]\d{9}$/.test(mobile);

  const generateAdmissionNumber = () => {
    const now = new Date();
    const year = now.getFullYear().toString().slice(-2);
    const random = Math.floor(1000 + Math.random() * 9000);
    return `ADM${year}${random}`;
  };

  const handleAddStudent = async () => {
    if (!newStudent.fullName.trim() || !newStudent.dateOfBirth || !newStudent.mobileNumber.trim() || !newStudent.studentClass.trim()) {
      toast({
        title: 'Missing fields',
        description: 'Please fill Name, Mobile Number and Class.',
        variant: 'destructive',
      });
      return;
    }

    if (!validateMobileNumber(newStudent.mobileNumber)) {
      toast({
        title: 'Invalid mobile number',
        description: 'Enter a valid 10-digit Indian mobile number.',
        variant: 'destructive',
      });
      return;
    }

    if (newStudent.secondaryMobileNumber.trim() && !validateMobileNumber(newStudent.secondaryMobileNumber)) {
      toast({
        title: 'Invalid second mobile number',
        description: 'Enter a valid 10-digit Indian mobile number.',
        variant: 'destructive',
      });
      return;
    }

    setAddingStudent(true);
    try {
      const admissionNumber = generateAdmissionNumber();
      const isoDate = new Date().toISOString().split('T')[0];
      const primaryMobile = newStudent.mobileNumber.trim();
      const secondaryMobile = newStudent.secondaryMobileNumber.trim();

      const searchClauses = [
        `contact_number.eq.${primaryMobile}`,
        `second_contact_number.eq.${primaryMobile}`,
      ];

      if (secondaryMobile) {
        searchClauses.push(`contact_number.eq.${secondaryMobile}`);
        searchClauses.push(`second_contact_number.eq.${secondaryMobile}`);
      }

      const { data: existingStudent, error: checkError } = await supabase
        .from('applications')
        .select('id')
        .or(searchClauses.join(','))
        .eq('date_of_birth', newStudent.dateOfBirth)
        .maybeSingle();

      if (checkError) {
        throw checkError;
      }

      if (existingStudent) {
        toast({
          title: 'Student already exists',
          description: 'A student with this mobile number already exists.',
          variant: 'destructive',
        });
        return;
      }

      const payload = {
        admission_number: admissionNumber,
        admission_type: 'Direct Admin Entry',
        full_name: newStudent.fullName.trim(),
        date_of_birth: newStudent.dateOfBirth,
        gender: newStudent.gender,
        current_school: newStudent.currentSchool.trim() || 'N/A',
        class: newStudent.studentClass.trim(),
        aadhaar_number: 'N/A',
        father_name: newStudent.fatherName.trim() || 'N/A',
        mother_name: newStudent.motherName.trim() || 'N/A',
        father_occupation: 'N/A',
        mother_occupation: 'N/A',
        contact_number: newStudent.mobileNumber.trim(),
        email: newStudent.email.trim() || 'na@visiona.local',
        sats_number: '',
        street_address: 'N/A',
        city: newStudent.city.trim() || 'N/A',
        state: newStudent.state.trim() || 'N/A',
        pin_code: '000000',
        landmark: null,
        last_year_percentage: 0,
        category: 'General',
        subjects_weak_in: null,
        exams_preparing_for: ['sainik'],
        payment_mode: 'Direct Entry',
        transaction_id: `ADMIN-${Date.now()}`,
        amount_paid: 0,
        place: 'Admin Office',
        declaration_date: isoDate,
        second_contact_number: secondaryMobile || null,
      };

      const { error } = await supabase
        .from('applications')
        .insert(payload);

      if (error) {
        throw error;
      }

      toast({
        title: 'Student added',
        description: `${newStudent.fullName} has been added successfully. Login: mobile number.`,
      });

      resetNewStudentForm();
      setIsAddStudentOpen(false);
      await fetchStudents();
    } catch (error: any) {
      console.error('Error adding student:', error);
      toast({
        title: 'Failed to add student',
        description: error?.message || 'Could not add student. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setAddingStudent(false);
    }
  };

  // Pagination logic
  const totalPages = Math.ceil(filteredStudents.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentStudents = filteredStudents.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="w-full overflow-x-hidden">
      <div className="space-y-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2 w-full xl:max-w-lg">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-on-surface-variant h-4 w-4" />
              <Input
                placeholder="Search students..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                }}
                className="pl-10 pr-3 text-sm h-10 rounded-xl"
              />
            </div>
            <Button
              onClick={fetchStudents}
              disabled={loading}
              size="icon"
              className="h-10 w-10 shrink-0"
              aria-label="Refresh students"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>

          <div className="grid grid-cols-2 xl:flex xl:flex-row gap-2 xl:gap-3 w-full xl:w-auto">
            <Select value={standardFilter} onValueChange={setStandardFilter}>
              <SelectTrigger className="h-10 w-full xl:w-40 text-xs sm:text-sm">
                <SelectValue placeholder="Standard: All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Standard: All</SelectItem>
                {[...new Set(students.map(s => (s.class || '').trim()).filter(Boolean))]
                  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
                  .map((cls) => (
                    <SelectItem key={cls} value={cls}>{`Std ${cls}`}</SelectItem>
                  ))}
              </SelectContent>
            </Select>

            <Select value={residentialFilter} onValueChange={setResidentialFilter}>
              <SelectTrigger className="h-10 w-full xl:w-44 text-xs sm:text-sm">
                <SelectValue placeholder="Stay Type: All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Stay Type: All</SelectItem>
                <SelectItem value="residential">{RESIDENCY_LABELS.residential}</SelectItem>
                <SelectItem value="non_residential">{RESIDENCY_LABELS.non_residential}</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={sortFilter}
              onValueChange={(value) => setSortFilter(value as 'recent' | 'az' | 'za' | 'adm_no')}
            >
              <SelectTrigger className="h-10 w-full xl:w-44 text-xs sm:text-sm">
                <SelectValue placeholder="Sort: Recent" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recent">Sort: Recent</SelectItem>
                <SelectItem value="az">Sort: A to Z</SelectItem>
                <SelectItem value="za">Sort: Z to A</SelectItem>
                <SelectItem value="adm_no">Sort: Admission No</SelectItem>
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 w-full xl:w-auto gap-1.5"
              disabled={filteredStudents.length === 0}
              onClick={() =>
                downloadCsv(
                  `visiona-students-${new Date().toISOString().slice(0, 10)}`,
                  ['Admission No', 'Full Name', 'Class', 'Stay Type', 'DOB', 'Gender', 'Mobile', 'Alt Mobile', 'Father Name', 'Mother Name', 'Current School', 'City'],
                  filteredStudents.map((s) => [
                    s.admission_number,
                    s.full_name,
                    s.class,
                    s.residency_type === 'residential' ? RESIDENCY_LABELS.residential : RESIDENCY_LABELS.non_residential,
                    s.date_of_birth,
                    s.gender,
                    s.contact_number,
                    s.second_contact_number || '',
                    s.father_name,
                    s.mother_name,
                    s.current_school,
                    s.city,
                  ])
                )
              }
            >
              <Download className="h-4 w-4" />
              Export CSV
            </Button>

            <Dialog open={isAddStudentOpen} onOpenChange={setIsAddStudentOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="tertiary" className="h-10 w-full xl:w-auto px-4">
                  Add Student
                </Button>
              </DialogTrigger>
              <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-2xl max-h-[88svh] overflow-y-auto rounded-[16px] p-5 sm:p-6">
                <DialogHeader>
                  <DialogTitle className="font-headline text-2xl">Add Admitted Student</DialogTitle>
                  <DialogDescription>
                    Add a student directly without admission form. Student can login using mobile number and date of birth.
                  </DialogDescription>
                </DialogHeader>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 py-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="fullName">Student Name *</Label>
                    <Input
                      id="fullName"
                      value={newStudent.fullName}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, fullName: e.target.value }))}
                      placeholder="Enter student full name"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="dateOfBirth">Date of Birth *</Label>
                    <Input
                      id="dateOfBirth"
                      type="date"
                      value={newStudent.dateOfBirth}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, dateOfBirth: e.target.value }))}
                      className="font-numeric"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="mobileNumber">Mobile Number *</Label>
                    <Input
                      id="mobileNumber"
                      type="tel"
                      maxLength={10}
                      value={newStudent.mobileNumber}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, mobileNumber: e.target.value.replace(/\D/g, '') }))}
                      placeholder="10-digit mobile number"
                      className="font-numeric"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="secondaryMobileNumber">Second Mobile Number</Label>
                    <Input
                      id="secondaryMobileNumber"
                      type="tel"
                      maxLength={10}
                      value={newStudent.secondaryMobileNumber}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, secondaryMobileNumber: e.target.value.replace(/\D/g, '') }))}
                      placeholder="Optional second mobile number"
                      className="font-numeric"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="studentClass">Class *</Label>
                    <Input
                      id="studentClass"
                      value={newStudent.studentClass}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, studentClass: e.target.value }))}
                      placeholder="Example: 7"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="gender">Gender</Label>
                    <Select
                      value={newStudent.gender}
                      onValueChange={(value) => setNewStudent(prev => ({ ...prev, gender: value }))}
                    >
                      <SelectTrigger id="gender">
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Male">Male</SelectItem>
                        <SelectItem value="Female">Female</SelectItem>
                        <SelectItem value="Other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="fatherName">Father Name</Label>
                    <Input
                      id="fatherName"
                      value={newStudent.fatherName}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, fatherName: e.target.value }))}
                      placeholder="Enter father name"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="motherName">Mother Name</Label>
                    <Input
                      id="motherName"
                      value={newStudent.motherName}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, motherName: e.target.value }))}
                      placeholder="Enter mother name"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={newStudent.email}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="Optional"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="currentSchool">Current School</Label>
                    <Input
                      id="currentSchool"
                      value={newStudent.currentSchool}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, currentSchool: e.target.value }))}
                      placeholder="Optional"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="city">City</Label>
                    <Input
                      id="city"
                      value={newStudent.city}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, city: e.target.value }))}
                      placeholder="Optional"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="state">State</Label>
                    <Input
                      id="state"
                      value={newStudent.state}
                      onChange={(e) => setNewStudent(prev => ({ ...prev, state: e.target.value }))}
                      placeholder="Optional"
                    />
                  </div>
                </div>

                <DialogFooter className="gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      resetNewStudentForm();
                      setIsAddStudentOpen(false);
                    }}
                    disabled={addingStudent}
                  >
                    Cancel
                  </Button>
                  <Button onClick={handleAddStudent} disabled={addingStudent}>
                    {addingStudent ? 'Adding...' : 'Add Student'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Results Count */}
        <div className="text-xs sm:text-sm font-numeric text-on-surface-variant">
          {filteredStudents.length} students
          {totalPages > 1 && (
            <span className="ml-1">
              • Page {currentPage}/{totalPages}
            </span>
          )}
        </div>

        {loading ? (
          <BrandLoader size="sm" label="Loading students…" />
        ) : filteredStudents.length === 0 ? (
          <div className="text-center py-8">
            <Users className="h-12 w-12 text-on-surface-variant/40 mx-auto mb-3" />
            <p className="text-on-surface-variant text-base">No students found</p>
            <p className="text-on-surface-variant/75 text-xs mt-1">
              {students.length === 0
                ? "No students have been added yet."
                : "Try adjusting your search"
              }
            </p>
          </div>
        ) : (
          <>
            {/* Mobile List View - name row opens the student actions dialog */}
            <div className="block sm:hidden space-y-2">
              {currentStudents.map((student) => (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => setPreviewStudent(student)}
                  aria-label={`Open actions for ${student.full_name}`}
                  className="w-full flex items-center gap-3 rounded-[14px] border border-outline-variant/70 bg-surface-container-low/60 px-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex-1 min-w-0 flex flex-col">
                    <span className="font-bold text-sm text-on-surface truncate">{student.full_name}</span>
                    <span className="text-xs text-on-surface-variant truncate font-numeric">
                      Class {student.class} · {RESIDENCY_LABELS[student.residency_type || 'non_residential']}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-on-surface-variant" />
                </button>
              ))}
            </div>

            {/* Desktop/Tablet Grid View */}
            <div className="hidden sm:grid sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
              {currentStudents.map((student) => (
                <div key={student.id} className="group flex flex-col gap-2.5 rounded-[20px] border border-outline-variant/70 bg-surface-container-low/60 p-2.5">
                  <button
                    type="button"
                    onClick={() => setPreviewStudent(student)}
                    aria-label={`Preview ID card for ${student.full_name}`}
                    className="text-left rounded-[16px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 transition-transform duration-100 group-hover:-translate-y-0.5"
                  >
                    <StudentIdCard student={student} />
                  </button>

                  <div className="flex items-center gap-1.5">
                    <Button
                      onClick={() => openPhonePicker(student, 'whatsapp')}
                      size="sm"
                      className="flex-1 gap-1.5"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </Button>
                    <Button
                      onClick={() => openPhonePicker(student, 'call')}
                      size="sm"
                      variant="outline"
                      className="flex-1 gap-1.5"
                      aria-label={`Call ${student.full_name}`}
                    >
                      <Phone className="h-3.5 w-3.5" />
                      Call
                    </Button>
                    <Button
                      onClick={() => setPreviewStudent(student)}
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      aria-label={`Preview ID card for ${student.full_name}`}
                    >
                      <Expand className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Select
                      value={student.residency_type || 'non_residential'}
                      onValueChange={(value) => handleResidencyChange(student.id, value as 'residential' | 'non_residential')}
                      disabled={residencyUpdatingId === student.id}
                    >
                      <SelectTrigger className="h-8 flex-1 text-meta px-2.5">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="residential">{RESIDENCY_LABELS.residential}</SelectItem>
                        <SelectItem value="non_residential">{RESIDENCY_LABELS.non_residential}</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      onClick={() => void downloadStudentIdCardPdf(student)}
                      size="sm"
                      variant="outline"
                      className="gap-1.5 text-meta"
                      title="Download ID Card PDF"
                    >
                      <Download className="h-3.5 w-3.5" />
                      ID PDF
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      onClick={() => void downloadAdmitCardPdf(student)}
                      size="sm"
                      variant="ghost"
                      className="gap-1.5 text-meta"
                    >
                      <FileCheck className="h-3.5 w-3.5" />
                      Admit Card
                    </Button>
                    <Button
                      onClick={() => void handleDownloadStudentReportCard(student)}
                      size="sm"
                      variant="ghost"
                      className="gap-1.5 text-meta"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Report Card
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-4 sm:mt-6 pt-4 border-t border-outline-variant">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="h-8 w-8 p-0 sm:w-auto sm:px-3"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="hidden sm:inline ml-1">Prev</span>
                </Button>

                  {/* Page Numbers - Fewer on mobile */}
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(3, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage <= 2) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 1) {
                        pageNum = totalPages - 2 + i;
                      } else {
                        pageNum = currentPage - 1 + i;
                      }

                      return (
                        <Button
                          key={pageNum}
                          variant={currentPage === pageNum ? "default" : "outline"}
                          size="sm"
                          onClick={() => handlePageChange(pageNum)}
                          className="w-8 h-8 p-0 text-xs"
                        >
                          {pageNum}
                        </Button>
                      );
                    })}
                  </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="h-8 w-8 p-0 sm:w-auto sm:px-3"
                >
                  <span className="hidden sm:inline mr-1">Next</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </>
        )}

      {/* WhatsApp Messaging Modal */}
      {selectedStudent && (
        <WhatsAppMessaging
          studentName={selectedStudent.full_name}
          amountPaid={0}
          paymentDate={new Date().toISOString().split('T')[0]}
          paymentType="General Communication"
          dueAmount={0}
          phoneNumber={selectedStudent.contact_number}
          isOpen={showWhatsAppModal}
          onClose={handleCloseWhatsApp}
        />
      )}

      <Dialog open={!!previewStudent} onOpenChange={(open) => { if (!open) setPreviewStudent(null); }}>
        <DialogContent className="max-w-md p-0 overflow-hidden">
          <div className="p-5 pb-0">
            <DialogHeader>
              <DialogTitle className="font-headline text-lg">Student ID Card</DialogTitle>
              <DialogDescription>Preview at printable size. Download for the A6 PDF.</DialogDescription>
            </DialogHeader>
          </div>
          {previewStudent && (
            <div className="px-5 py-4">
              <StudentIdCard student={previewStudent} variant="full" />
            </div>
          )}
          <div className="px-5 pb-2">
            <Select
              value={previewStudent?.residency_type || 'non_residential'}
              onValueChange={(value) => previewStudent && handleResidencyChange(previewStudent.id, value as 'residential' | 'non_residential')}
              disabled={!previewStudent || residencyUpdatingId === previewStudent.id}
            >
              <SelectTrigger className="h-10 text-meta">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="residential">{RESIDENCY_LABELS.residential}</SelectItem>
                <SelectItem value="non_residential">{RESIDENCY_LABELS.non_residential}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-2 px-5 pb-5">
            <Button className="flex-1 gap-1.5" onClick={() => previewStudent && void downloadStudentIdCardPdf(previewStudent)}>
              <IdCard className="h-4 w-4" />
              Download PDF
            </Button>
            <Button variant="outline" className="flex-1 gap-1.5" onClick={() => previewStudent && openPhonePicker(previewStudent, 'whatsapp')}>
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </Button>
            <Button variant="outline" className="flex-1 gap-1.5" onClick={() => previewStudent && openPhonePicker(previewStudent, 'call')}>
              <Phone className="h-4 w-4" />
              Call
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!phonePickerStudent}
        onOpenChange={(open) => {
          if (!open) {
            setPhonePickerStudent(null);
            setPhonePickerAction(null);
          }
        }}
      >
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-md rounded-[16px] p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>Choose Mobile Number</DialogTitle>
            <DialogDescription>
              Select which number to use for {phonePickerAction === 'whatsapp' ? 'WhatsApp' : 'calling'}.
            </DialogDescription>
          </DialogHeader>

          {phonePickerStudent && (
            <div className="space-y-3">
              {getStudentPhones(phonePickerStudent).map((phone) => (
                <Button
                  key={phone}
                  type="button"
                  onClick={() => handlePhoneChoice(phone)}
                  className={`w-full justify-between ${phonePickerAction === 'whatsapp' ? 'bg-success text-success-foreground hover:bg-success/90' : ''}`}
                >
                  <span>{phone}</span>
                  <span>{phonePickerAction === 'whatsapp' ? 'WhatsApp' : 'Call'}</span>
                </Button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
    </div>
  );
};

export default StudentsSection;