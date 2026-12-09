import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { supabase } from '@/integrations/supabase/client';
import { navigateToPublicHome } from '@/utils/portalDomain';
import { Lock, Mail, ArrowLeft, Shield, Sun, Moon } from 'lucide-react';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const { login, user } = useAuth();
  const { isDarkMode, toggleTheme } = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/students', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmed = email.trim();
    if (!trimmed || !password.trim()) {
      return;
    }

    setIsLoggingIn(true);
    let loginEmail = trimmed;

    if (!trimmed.includes('@')) {
      const digits = trimmed.replace(/\D/g, '');
      const { data: resolvedEmail, error: lookupError } = await supabase.rpc(
        'staff_email_by_mobile',
        { input_mobile: trimmed }
      );

      if (!lookupError && resolvedEmail) {
        loginEmail = resolvedEmail;
      } else if (digits) {
        loginEmail = `${digits}@staff.visiona.edu`;
      }
    }

    const success = await login(loginEmail, password);

    if (success) {
      navigate('/students', { replace: true });
    }

    setIsLoggingIn(false);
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
              <div className="inline-flex items-center gap-1.5 rounded-full bg-tertiary-container/15 px-3 py-1 text-xs font-bold text-tertiary">
                <Shield className="h-3.5 w-3.5" />
                <span>Administration</span>
              </div>
              <div>
                <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
                  Admin / Teacher sign in
                </h1>
                <p className="text-sm text-on-surface-variant mt-1">
                  Sign in with your verified staff email or mobile number
                </p>
              </div>
            </div>

            {/* Login Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-bold text-on-surface">
                  Email or mobile number
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
                  <Input
                    id="email"
                    type="text"
                    placeholder="admin@visiona.com or mobile number"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-10 h-11"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs font-bold text-on-surface">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 h-11"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                variant="tertiary"
                className="w-full h-11 mt-2"
                disabled={isLoggingIn || !email.trim() || !password.trim()}
              >
                {isLoggingIn ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    Verifying credentials…
                  </span>
                ) : (
                  'Sign in to dashboard'
                )}
              </Button>
            </form>

            <p className="text-xs text-center text-on-surface-variant pt-4 border-t border-outline-variant">
              Protected academy workspace. Authorized staff only.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Login;
