import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, GraduationCap, Compass, ArrowRight, Sun, Moon, RefreshCw } from 'lucide-react';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { safeStorage } from '@/utils/safeStorage';
import { useTheme } from '@/contexts/ThemeContext';
import { useToast } from '@/hooks/use-toast';
import {
  BUILTIN_BUNDLE_VERSION,
  getActiveOtaVersion,
  checkForOtaUpdate,
  applyPendingOtaUpdate,
} from '@/utils/otaUpdater';
import BrandLoader from '@/components/BrandLoader';

const MobileRoleSelection = () => {
  const navigate = useNavigate();
  const [checkingSession, setCheckingSession] = useState(true);
  const [appVersion, setAppVersion] = useState(BUILTIN_BUNDLE_VERSION);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const { isDarkMode, toggleTheme } = useTheme();
  const { toast } = useToast();

  useEffect(() => {
    void getActiveOtaVersion().then(setAppVersion);
  }, []);

  const handleManualUpdateCheck = async () => {
    setCheckingUpdate(true);
    try {
      const res = await checkForOtaUpdate();
      setAppVersion(res.activeVersion);
      if (res.status === 'downloaded' && res.bundleId) {
        toast({
          title: `Installing v${res.latestVersion}…`,
          description: 'Applying update and restarting app.',
        });
        await applyPendingOtaUpdate(res.bundleId);
      } else if (res.status === 'up-to-date') {
        toast({
          title: 'App is up to date',
          description: `Running latest version v${res.activeVersion}.`,
        });
      } else if (res.status === 'error') {
        toast({
          title: 'Update check failed',
          description: res.error || 'Please check internet connection.',
          variant: 'destructive',
        });
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    const checkExistingLogin = async () => {
      try {
        const studentData = safeStorage.getItem('visiona_student_data');
        if (studentData) {
          navigate('/student-dashboard', { replace: true });
          return;
        }

        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          navigate('/admin-dashboard', { replace: true });
          return;
        }
      } finally {
        if (mounted) setCheckingSession(false);
      }
    };

    checkExistingLogin();

    return () => {
      mounted = false;
    };
  }, [navigate]);

  if (checkingSession) {
    return (
      <BrandLoader
        fullScreen
        label="Checking saved session…"
        className="pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      />
    );
  }

  return (
    <div className="min-h-[100svh] w-full bg-surface text-on-surface px-4 sm:px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col items-center justify-center animate-in">
      <div className="w-full max-w-sm flex justify-end mb-4">
        <Button
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          className="h-9 w-9 rounded-full"
        >
          {isDarkMode ? <Sun className="h-4 w-4 text-warning" /> : <Moon className="h-4 w-4 text-on-surface-variant" />}
        </Button>
      </div>

      <Card className="w-full max-w-sm p-5 mb-4">
        <div className="flex items-center gap-4">
          <img src="/logo.png" alt="Visiona Academy" className="h-12 w-12 shrink-0 object-contain" />
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary mb-0.5">
              <Compass className="h-3.5 w-3.5" />
              <span>Botanical Academy</span>
            </div>
            <h1 className="font-headline text-2xl font-bold text-on-surface leading-tight">
              Welcome to Visiona
            </h1>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Select your portal to continue
            </p>
          </div>
        </div>
      </Card>

      <div className="w-full max-w-sm space-y-3">
        <Card
          onClick={() => navigate('/student-login')}
          className="p-5 cursor-pointer hover:border-primary transition-all duration-100 active:scale-[0.98] group"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-[12px] bg-primary-container/15 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-base text-on-surface">Student portal</h3>
              <p className="text-xs text-on-surface-variant">Fees, homework, marks & quizzes</p>
            </div>
            <ArrowRight className="w-4 h-4 text-on-surface-variant group-hover:text-primary transition-colors" />
          </div>
        </Card>

        <Card
          onClick={() => navigate('/login')}
          className="p-5 cursor-pointer hover:border-tertiary transition-all duration-100 active:scale-[0.98] group"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-[12px] bg-tertiary-container/15 text-tertiary group-hover:bg-tertiary group-hover:text-tertiary-foreground transition-colors">
              <User className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-base text-on-surface">Teacher / Admin</h3>
              <p className="text-xs text-on-surface-variant">Manage admissions, fees & records</p>
            </div>
            <ArrowRight className="w-4 h-4 text-on-surface-variant group-hover:text-tertiary transition-colors" />
          </div>
        </Card>
      </div>

      <div className="pt-6 flex flex-col items-center gap-2">
        <p className="font-numeric text-xs text-center text-on-surface-variant">
          Visiona Education Academy • v{appVersion}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={checkingUpdate}
          onClick={() => void handleManualUpdateCheck()}
          className="h-7 text-xs gap-1.5 text-primary"
        >
          <RefreshCw className={`h-3 w-3 ${checkingUpdate ? 'animate-spin' : ''}`} />
          {checkingUpdate ? 'Checking…' : 'Check for update'}
        </Button>
      </div>
    </div>
  );
};

export default MobileRoleSelection;
