import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from '@/contexts/ThemeContext';
import { supabase } from "@/integrations/supabase/client";
import { Phone, ArrowLeft, GraduationCap, Sun, Moon, Calendar } from 'lucide-react';
import { safeStorage } from '@/utils/safeStorage';
import { navigateToPublicHome } from '@/utils/portalDomain';

const StudentLogin = () => {
  const [mobileNumber, setMobileNumber] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { toast } = useToast();
  const { isDarkMode, toggleTheme } = useTheme();

  useEffect(() => {
    const studentData = safeStorage.getItem('visiona_student_data');
    if (studentData) {
      navigate('/student-dashboard', { replace: true });
    }
  }, [navigate]);

  const validateMobileNumber = (mobile: string) => {
    const mobileRegex = /^[6-9]\d{9}$/;
    return mobileRegex.test(mobile);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!mobileNumber.trim()) {
      setError('Please enter mobile number');
      return;
    }

    if (!validateMobileNumber(mobileNumber)) {
      setError('Please enter a valid 10-digit mobile number');
      return;
    }

    if (!dateOfBirth.trim()) {
      setError('Please enter your date of birth');
      return;
    }

    setIsLoggingIn(true);

    try {
      const cleanedMobile = mobileNumber.trim();
      const cleanedDob = dateOfBirth.trim();
      let studentData: {
        id: string;
        admission_number: string;
        full_name: string;
        class: string;
        father_name: string;
        contact_number: string;
        second_contact_number?: string | null;
        email: string;
      } | null = null;

      const { data: rpcRows, error: rpcError } = await supabase.rpc('student_login_lookup', {
        input_mobile: cleanedMobile,
        input_dob: cleanedDob,
      });

      if (!rpcError) {
        studentData = rpcRows && rpcRows.length > 0 ? rpcRows[0] : null;
      } else {
        const isMissingRpc =
          rpcError.code === 'PGRST202' ||
          rpcError.message?.toLowerCase().includes('could not find the function');

        if (!isMissingRpc) {
          throw rpcError;
        }

        const { data: studentRows, error: fetchError } = await supabase
          .from('applications')
          .select('id, admission_number, full_name, class, father_name, contact_number, second_contact_number, email')
          .or(`contact_number.eq.${cleanedMobile},second_contact_number.eq.${cleanedMobile}`)
          .eq('date_of_birth', cleanedDob)
          .order('created_at', { ascending: false })
          .limit(1);

        if (fetchError) {
          throw fetchError;
        }

        studentData = studentRows && studentRows.length > 0 ? studentRows[0] : null;
      }

      if (!studentData) {
        setError('Invalid mobile number or date of birth. Please check your credentials.');
        return;
      }

      safeStorage.setItem(
        'visiona_student_data',
        JSON.stringify({ ...studentData, _sessionTs: Date.now() })
      );

      toast({
        title: "Login Successful",
        description: `Welcome back, ${studentData.full_name}!`,
      });

      navigate('/student-dashboard', { replace: true });
    } catch (error) {
      console.error('Login error:', error);
      setError('An error occurred during login. Please try again.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface px-4 py-6 sm:p-8 flex flex-col items-center justify-center animate-in">
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigateToPublicHome(navigate)}
            className="gap-2 text-on-surface-variant hover:text-on-surface"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to home
          </Button>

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

        <Card className="p-6 sm:p-8">
          <CardContent className="p-0 space-y-6">
            {/* Header */}
            <div className="text-center space-y-3">
              <img
                src="/logo.png"
                alt="Visiona Logo"
                className="mx-auto w-16 h-16 object-contain"
              />
              <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-container/15 px-3 py-1 text-xs font-bold text-primary">
                <GraduationCap className="h-3.5 w-3.5" />
                <span>Student Portal</span>
              </div>
              <div>
                <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
                  Student sign in
                </h1>
                <p className="text-sm text-on-surface-variant mt-1">
                  Enter your registered 10-digit mobile number and date of birth
                </p>
              </div>
            </div>

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="mobile" className="text-xs font-bold text-on-surface">
                  Mobile number
                </Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
                  <Input
                    id="mobile"
                    type="tel"
                    placeholder="10-digit registered mobile"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, ''))}
                    className="pl-10 h-11 font-numeric"
                    required
                    maxLength={10}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dob" className="text-xs font-bold text-on-surface">
                  Date of birth
                </Label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant pointer-events-none" />
                  <Input
                    id="dob"
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="pl-10 h-11 font-numeric"
                    required
                    max={new Date().toISOString().split('T')[0]}
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-[8px] border border-destructive/30 bg-destructive-container px-4 py-3 text-sm text-destructive-on-container">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full h-11"
                disabled={isLoggingIn || !mobileNumber.trim() || !dateOfBirth.trim()}
              >
                {isLoggingIn ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    Accessing portal…
                  </span>
                ) : (
                  'Open student dashboard'
                )}
              </Button>
            </form>

            <p className="text-xs text-center text-on-surface-variant pt-4 border-t border-outline-variant">
              Having trouble logging in? Contact the Visiona academy office.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default StudentLogin;
