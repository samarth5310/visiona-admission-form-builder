import { useEffect } from 'react';
import { useLocation, useNavigate, Outlet } from 'react-router-dom';
import { Home, FileText, Users, BookOpen, GraduationCap, CreditCard, Upload, CheckCircle2, ScanLine, Settings, LogOut } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { registerAndroidPush } from '@/utils/pushNotifications';
import PortalShell from '@/components/PortalShell';
import { AdminNotificationDialog } from '@/components/notifications/AdminNotificationDialog';

const AdminLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { isDarkMode } = useTheme();

  useEffect(() => {
    if (user?.role) {
      void registerAndroidPush({ role: user.role });
    }
  }, [user?.role]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isSuperAdmin = user?.role === 'admin';

  const adminNavItems = [
    { id: 'home', label: 'Home', path: '/admin-dashboard', icon: Home },
    ...(isSuperAdmin ? [{ id: 'admission', label: 'Admission', path: '/admission', icon: FileText }] : []),
    { id: 'students', label: 'Students', path: '/students', icon: Users },
    { id: 'homework', label: 'Homework', path: '/homework', icon: BookOpen },
    { id: 'marks', label: 'Marks', path: '/marks', icon: GraduationCap },
    ...(isSuperAdmin ? [{ id: 'fees', label: 'Fees', path: '/fees', icon: CreditCard }] : []),
    { id: 'documents', label: 'Documents', path: '/documents', icon: Upload },
    { id: 'quizzes', label: 'Quizzes', path: '/quizzes', icon: CheckCircle2 },
    { id: 'omr', label: 'OMR Scan', path: '/omr-scanner', icon: ScanLine },
    ...(isSuperAdmin ? [{ id: 'settings', label: 'Settings', path: '/settings', icon: Settings }] : []),
    { id: 'logout', label: 'Logout', icon: LogOut },
  ];

  const activeAdminId = adminNavItems.find((item) => item.path === location.pathname)?.id || 'home';

  const handleAdminNavChange = (id: string) => {
    if (id === 'logout') {
      void handleLogout();
      return;
    }

    const target = adminNavItems.find((item) => item.id === id);
    if (target?.path) {
      navigate(target.path);
    }
  };

  return (
    <PortalShell
      role="admin"
      items={adminNavItems}
      activeId={activeAdminId}
      onNavChange={handleAdminNavChange}
      userName={user?.name || (user?.role === 'teacher' ? 'Teacher' : 'Super Admin')}
      userSubtitle={user?.role === 'teacher' ? 'Teacher' : 'Super Admin'}
      headerActions={<AdminNotificationDialog />}
      transitionKey={location.pathname}
    >
      <Outlet context={{ isDarkMode }} />
    </PortalShell>
  );
};

export default AdminLayout;
