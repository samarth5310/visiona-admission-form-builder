import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, GraduationCap, School, Calendar, FileText, CreditCard, BookOpen, ArrowRight, Trophy } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { ACADEMY_CONFIG, getAcademicYear } from '@/config/academy';
import AdminAchieversModal from '@/components/AdminAchieversModal';
import AdminInquiriesPanel from '@/components/AdminInquiriesPanel';
import AdminNoticeBoardPanel from '@/components/AdminNoticeBoardPanel';
import { useAuth } from '@/contexts/AuthContext';

const AdminDashboardHome = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [achieversModalOpen, setAchieversModalOpen] = useState(false);
  const isSuperAdmin = user?.role === 'admin';

  const { data: studentCount = 0, isLoading: loading } = useQuery({
    queryKey: ['admin-student-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('applications')
        .select('*', { count: 'exact', head: true });
      if (error) throw error;
      return count || 0;
    },
  });

  const quickActions = [
    ...(isSuperAdmin ? [{ label: 'New admission', desc: 'Enroll student', path: '/admission', icon: FileText }] : []),
    { label: 'Student directory', desc: 'Profiles & calls', path: '/students', icon: Users },
    ...(isSuperAdmin ? [{ label: 'Fees & UPI review', desc: 'Verify UTRs', path: '/fees', icon: CreditCard }] : []),
    { label: 'Record marks', desc: 'Tests & grades', path: '/marks', icon: GraduationCap },
    { label: 'Assign homework', desc: 'Drive links', path: '/homework', icon: BookOpen },
  ];

  return (
    <div className="space-y-6 animate-in">
      {/* Editorial Page Header */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-[12px] bg-tertiary-container/15 text-tertiary">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display-md text-on-surface leading-tight">
                Admin Dashboard
              </h1>
              <p className="text-sm text-on-surface-variant mt-0.5">
                Visiona Education Academy Management System
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAchieversModalOpen(true)}
              className="gap-2 w-full sm:w-auto"
            >
              <Trophy className="h-4 w-4 text-primary" />
              Manage achievers
            </Button>
            {isSuperAdmin && (
              <Button onClick={() => navigate('/admission')} className="gap-2 w-full sm:w-auto">
                Add new student
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Stepped Tonal KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Total students
            </span>
            <div className="p-2 rounded-[8px] bg-primary-container/15 text-primary">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="font-numeric text-3xl font-bold text-on-surface">
            {loading ? '…' : studentCount}
          </div>
          <p className="text-xs text-primary font-bold mt-1">Active enrollments</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Academic year
            </span>
            <div className="p-2 rounded-[8px] bg-tertiary-container/15 text-tertiary">
              <Calendar className="h-4 w-4" />
            </div>
          </div>
          <div className="font-numeric text-3xl font-bold text-on-surface">{getAcademicYear(true)}</div>
          <p className="text-xs text-on-surface-variant mt-1">Current session</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Academy status
            </span>
            <div className="p-2 rounded-[8px] bg-success-container text-success-on-container">
              <School className="h-4 w-4" />
            </div>
          </div>
          <div className="font-headline text-3xl font-bold text-success">Active</div>
          <p className="text-xs text-on-surface-variant mt-1">Operations normal</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Courses
            </span>
            <div className="p-2 rounded-[8px] bg-secondary-container/20 text-secondary">
              <GraduationCap className="h-4 w-4" />
            </div>
          </div>
          <div className="font-numeric text-3xl font-bold text-on-surface">6+</div>
          <p className="text-xs text-secondary font-bold mt-1">Navodaya, Sainik & more</p>
        </Card>
      </div>

      {/* Academy Details & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Academy Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <h3 className="font-bold text-base text-on-surface">Visiona Education Academy</h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Specialized coaching center for competitive entrance exams including Navodaya, Sainik, Morarji, Kittur, RMS, and Alvas.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="p-3.5 rounded-[8px] border border-outline-variant bg-surface-container-low">
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Contact</p>
                <p className="font-numeric font-bold text-sm text-on-surface mt-1">{ACADEMY_CONFIG.primaryPhone}</p>
              </div>
              <div className="p-3.5 rounded-[8px] border border-outline-variant bg-surface-container-low">
                <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Location</p>
                <p className="font-bold text-sm text-on-surface mt-1">{ACADEMY_CONFIG.addressShort}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.path}
                  type="button"
                  onClick={() => navigate(action.path)}
                  className="flex items-center gap-3 p-3 rounded-[8px] border border-outline-variant bg-surface-container-low hover:border-primary hover:bg-surface-container-high text-left transition-colors duration-100"
                >
                  <div className="p-2 rounded-[8px] bg-primary-container/15 text-primary shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-on-surface truncate">{action.label}</p>
                    <p className="text-xs text-on-surface-variant truncate">{action.desc}</p>
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Pending Online Admission Inquiries */}
      <AdminInquiriesPanel />

      {/* Student Notice Board Management */}
      <AdminNoticeBoardPanel />

      <AdminAchieversModal
        isOpen={achieversModalOpen}
        onClose={() => setAchieversModalOpen(false)}
      />
    </div>
  );
};

export default AdminDashboardHome;
