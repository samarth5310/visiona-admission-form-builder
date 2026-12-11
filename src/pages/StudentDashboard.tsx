import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BookOpen, CreditCard, GraduationCap, Home, DollarSign, BellRing, CheckCircle2, FolderOpen, LogOut, Pin, UserCircle } from 'lucide-react';
import StudentHomework from '@/components/StudentHomework';
import StudentMarks from '@/components/StudentMarks';
import StudentFeeDetails from '@/components/StudentFeeDetails';
import StudentQuiz from '@/components/StudentQuiz';
import StudentLeaderboard from '@/components/StudentLeaderboard';
import StudentDocuments from '@/components/StudentDocuments';
import StudentProfile from '@/components/StudentProfile';
import PortalShell from '@/components/PortalShell';
import { StudentNotificationBell } from '@/components/notifications/StudentNotificationBell';
import { useNotifications } from '@/contexts/NotificationContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/hooks/use-toast';
import { registerAndroidPush } from '@/utils/pushNotifications';
import { formatDistanceToNow } from 'date-fns';
import { supabase } from "@/integrations/supabase/client";
import { safeStorage } from '@/utils/safeStorage';
import BrandLoader from '@/components/BrandLoader';

const StudentDashboard = () => {
  const navigate = useNavigate();
  const { isDarkMode } = useTheme();
  const { toast } = useToast();
  const [studentData, setStudentData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('profile');
  const { notifications } = useNotifications();
  const { data: fees = { total: 0, paid: 0 } } = useQuery({
    queryKey: ['student-dashboard-fees', studentData?.id],
    enabled: Boolean(studentData?.id),
    queryFn: async () => {
      const { data: feeData } = await supabase
        .from('student_fees')
        .select('total_fees, paid_amount')
        .eq('application_id', studentData.id)
        .maybeSingle();

      return {
        total: feeData?.total_fees || 0,
        paid: feeData?.paid_amount || 0,
      };
    },
  });

  const { data: announcements = [] } = useQuery({
    queryKey: ['student-announcements', studentData?.class],
    enabled: Boolean(studentData),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('announcements')
        .select('*')
        .eq('is_active', true)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(20);
      if (error || !data) return [];
      return data.filter(
        (item) => item.target_class === 'All' || item.target_class === studentData?.class
      );
    },
  });

  useEffect(() => {
    const data = safeStorage.getItem('visiona_student_data');
    if (!data) {
      navigate('/', { replace: true });
      return;
    }

    try {
      const parsedData = JSON.parse(data);
      setStudentData(parsedData);
      void registerAndroidPush(
        {
          role: 'student',
          studentId: parsedData?.id || null,
          studentClass: parsedData?.class || null,
        },
        (title, body) => {
          toast({ title, description: body });
        }
      );
    } catch (error) {
      console.error('Error parsing student data:', error);
      safeStorage.removeItem('visiona_student_data');
      navigate('/', { replace: true });
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  // Fees fetched and cached via React Query above

  const handleLogout = () => {
    safeStorage.removeItem('visiona_student_data');
    navigate('/', { replace: true });
  };

  if (loading) {
    return <BrandLoader fullScreen label="Loading dashboard…" />;
  }

  if (!studentData) return null;

  const filteredNotifications = notifications.filter(n => {
    if (n.filter_type === 'all') return true;
    if (n.filter_type === 'class' && studentData?.class === n.filter_value) return true;
    if (n.filter_type === 'student' && (studentData?.id === n.filter_value || studentData?.admission_number === n.filter_value)) return true;
    return false;
  });

  const renderActiveContent = () => {
    switch (activeTab) {
      case 'profile':
        return (
          <div className="space-y-6">
            {/* Quick Stats Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="p-5 cursor-pointer hover:border-primary transition-colors" onClick={() => setActiveTab('fees')}>
                <div className="flex items-center gap-4">
                  <div className="p-3.5 rounded-[12px] bg-primary-container/15 text-primary">
                    <DollarSign className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Total fees</p>
                    <h3 className="font-numeric text-3xl font-bold text-on-surface">
                      ₹{fees.total.toLocaleString()}
                    </h3>
                    <p className="font-numeric text-xs text-success mt-0.5 font-bold">
                      Paid: ₹{fees.paid.toLocaleString()}
                    </p>
                  </div>
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-center gap-4">
                  <div className="p-3.5 rounded-[12px] bg-secondary-container/20 text-secondary">
                    <BellRing className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Notice board</p>
                    <h3 className="font-numeric text-3xl font-bold text-on-surface">
                      {announcements.length + filteredNotifications.length}
                    </h3>
                    <p className="text-xs text-secondary mt-0.5 font-bold">From Academy Office</p>
                  </div>
                </div>
              </Card>
            </div>

            {/* Profile Details & Daily Notice Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <CardTitle>Student Profile</CardTitle>
                  <button
                    type="button"
                    onClick={() => setActiveTab('details')}
                    className="text-xs font-bold text-primary hover:underline shrink-0"
                  >
                    View full profile
                  </button>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-4">
                      <div>
                        <label className="text-xs uppercase tracking-wider font-bold text-on-surface-variant">Full name</label>
                        <p className="text-base font-bold text-on-surface mt-0.5">{studentData.full_name}</p>
                      </div>
                      <div>
                        <label className="text-xs uppercase tracking-wider font-bold text-on-surface-variant">Admission no</label>
                        <p className="font-numeric text-base font-bold text-on-surface mt-0.5">{studentData.admission_number || '—'}</p>
                      </div>
                      <div>
                        <label className="text-xs uppercase tracking-wider font-bold text-on-surface-variant">Class</label>
                        <p className="text-base font-bold text-on-surface mt-0.5">{studentData.class}</p>
                      </div>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <label className="text-xs uppercase tracking-wider font-bold text-on-surface-variant">Parent's name</label>
                        <p className="text-base font-bold text-on-surface mt-0.5">{studentData.father_name || '—'}</p>
                      </div>
                      <div>
                        <label className="text-xs uppercase tracking-wider font-bold text-on-surface-variant">Contact</label>
                        <p className="font-numeric text-base font-bold text-on-surface mt-0.5">{studentData.contact_number}</p>
                      </div>
                      <div>
                        <label className="text-xs uppercase tracking-wider font-bold text-on-surface-variant">Email</label>
                        <p className="text-base font-bold text-on-surface mt-0.5 break-all">{studentData.email || '—'}</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <CardTitle className="text-lg">Notice Board</CardTitle>
                  <Badge variant="outline" className="font-numeric text-[11px]">
                    {announcements.length + filteredNotifications.length} active
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-3 max-h-[340px] overflow-y-auto pr-2">
                  {announcements.length === 0 && filteredNotifications.length === 0 ? (
                    <div className="p-4 text-center text-sm text-on-surface-variant rounded-[8px] border border-dashed border-outline-variant">
                      No new notices.
                    </div>
                  ) : (
                    <>
                      {announcements.map((item) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-[8px] border border-outline-variant bg-surface-container-low space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5">
                              {item.is_pinned && (
                                <Badge variant="default" className="text-[10px] gap-1">
                                  <Pin className="h-2.5 w-2.5" />
                                  Pinned
                                </Badge>
                              )}
                              <Badge
                                variant={
                                  item.category === 'Exam'
                                    ? 'destructive'
                                    : item.category === 'Holiday'
                                      ? 'success'
                                      : item.category === 'Syllabus'
                                        ? 'secondary'
                                        : 'outline'
                                }
                                className="text-[10px]"
                              >
                                {item.category}
                              </Badge>
                            </div>
                            <span className="font-numeric text-[11px] text-on-surface-variant font-medium">
                              {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-on-surface">{item.title}</p>
                          <p className="text-xs text-on-surface-variant leading-relaxed whitespace-pre-line">
                            {item.message}
                          </p>
                        </div>
                      ))}

                      {filteredNotifications.map((notification) => (
                        <div key={notification.id} className="p-3 rounded-[8px] border border-outline-variant bg-surface-container-low">
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <span className="text-xs font-bold uppercase tracking-wider text-primary">Alert</span>
                            <span className="font-numeric text-[11px] text-on-surface-variant font-medium">
                              {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                            </span>
                          </div>
                          <p className="text-xs text-on-surface leading-relaxed">
                            {notification.message}
                          </p>
                        </div>
                      ))}
                    </>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Leaderboard Section */}
            <StudentLeaderboard />
          </div>
        );
      case 'quiz':
        return <StudentQuiz studentData={studentData} isDarkMode={isDarkMode} />;
      case 'homework':
        return <StudentHomework />;
      case 'marks':
        return <StudentMarks />;
      case 'fees':
        return <StudentFeeDetails />;
      case 'documents':
        return <StudentDocuments studentData={studentData} />;
      case 'details':
        return <StudentProfile studentData={studentData} />;
      default:
        return null;
    }
  };

  const studentNavItems = [
    { id: 'profile', label: 'Dashboard', icon: Home },
    { id: 'fees', label: 'Fees', icon: CreditCard },
    { id: 'quiz', label: 'Quizzes', icon: CheckCircle2 },
    { id: 'homework', label: 'Homework', icon: BookOpen },
    { id: 'marks', label: 'Results', icon: GraduationCap },
    { id: 'documents', label: 'Vault', icon: FolderOpen },
    { id: 'details', label: 'My Profile', icon: UserCircle },
    { id: 'logout', label: 'Logout', icon: LogOut },
  ];

  const handleStudentNavChange = (id: string) => {
    if (id === 'logout') {
      handleLogout();
      return;
    }
    setActiveTab(id);
  };

  return (
    <PortalShell
      role="student"
      items={studentNavItems}
      activeId={activeTab}
      onNavChange={handleStudentNavChange}
      userName={studentData.full_name}
      userSubtitle={studentData.class ? `Class ${studentData.class}` : 'Student'}
      headerActions={<StudentNotificationBell />}
      transitionKey={activeTab}
    >
      <div className="space-y-6">
        {activeTab === 'profile' && (
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-[12px] bg-primary-container/15 text-primary shrink-0">
                <GraduationCap className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <p className="font-numeric text-xs uppercase tracking-wider text-on-surface-variant mb-1">
                  {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                </p>
                <h1 className="font-display-md text-on-surface truncate">
                  Welcome back, {studentData.full_name}
                </h1>
                <p className="text-sm text-on-surface-variant">
                  Check your latest marks, fee status, and upcoming homework.
                </p>
              </div>
            </div>
          </Card>
        )}

        {renderActiveContent()}
      </div>
    </PortalShell>
  );
};

export default StudentDashboard;
