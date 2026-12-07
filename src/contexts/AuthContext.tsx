import React, { createContext, useContext, useState, useEffect } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface AuthUser {
  id: string;
  email?: string;
  name: string;
  role: 'admin' | 'teacher';
}

interface AuthContextType {
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function toAuthUser(session: Session, role: 'admin' | 'teacher'): AuthUser {
  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.user_metadata?.name || (role === 'teacher' ? 'Teacher' : 'Admin'),
    role,
  };
}

/**
 * Resolves staff role (`'admin' | 'teacher'`) using JWT claims first,
 * falling back to `get_staff_role` / `is_admin_user` RPC outside auth locks.
 */
async function verifyStaffRole(session: Session): Promise<'admin' | 'teacher' | null> {
  const claimRole = session.user.app_metadata?.role;
  if (claimRole === 'admin' || claimRole === 'teacher') {
    return claimRole;
  }

  try {
    const rpcPromise = supabase.rpc('get_staff_role');
    const timeoutPromise = new Promise<{ data: null; error: { message: string; code?: string } }>((resolve) =>
      setTimeout(() => resolve({ data: null, error: { message: 'timeout', code: 'TIMEOUT' } }), 2000)
    );

    const { data, error } = await Promise.race([rpcPromise, timeoutPromise]);

    if (!error) {
      if (data === 'admin' || data === 'teacher') return data;
      return null;
    }

    const isMissingOrTimeout =
      error.code === 'PGRST202' ||
      error.code === 'TIMEOUT' ||
      error.message?.toLowerCase().includes('could not find the function');

    if (isMissingOrTimeout) {
      // Backward compatibility before 20261207 migration is applied
      const { data: isAdmin } = await supabase.rpc('is_admin_user');
      if (isAdmin === true) return 'admin';
      const explicitRole =
        session.user.app_metadata?.role || session.user.user_metadata?.role;
      if (explicitRole === 'teacher') return 'teacher';
      return explicitRole ? (explicitRole === 'admin' ? 'admin' : null) : 'admin';
    }

    console.error('Staff verification RPC failed:', error);
    return null;
  } catch (err) {
    console.error('Staff verification error:', err);
    return null;
  }
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    let active = true;

    const initSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!active) return;

        if (session?.user) {
          const staffRole = await verifyStaffRole(session);
          if (!active) return;
          if (staffRole) {
            setUser(toAuthUser(session, staffRole));
          } else {
            await supabase.auth.signOut();
            setUser(null);
          }
        } else {
          setUser(null);
        }
      } catch (err) {
        console.error('Auth initialization error:', err);
        if (active) setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void initSession();

    // IMPORTANT: Keep onAuthStateChange synchronous — never await supabase.* calls
    // inside this callback, or supabase-js v2 will deadlock on the auth lock.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      if (event === 'SIGNED_OUT' || !session?.user) {
        setUser(null);
        setIsLoading(false);
        return;
      }

      const claimRole = session.user.app_metadata?.role;
      if (claimRole === 'admin' || claimRole === 'teacher') {
        setUser(toAuthUser(session, claimRole));
        setIsLoading(false);
        return;
      }

      // Defer RPC check outside the auth lock callback.
      setTimeout(() => {
        if (!active) return;
        void verifyStaffRole(session).then(async (staffRole) => {
          if (!active) return;
          if (staffRole) {
            setUser(toAuthUser(session, staffRole));
          } else {
            await supabase.auth.signOut();
            setUser(null);
          }
          setIsLoading(false);
        });
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        console.error('Authentication error:', error);
        toast({
          title: "Login Failed",
          description: error.message || "Invalid email or password",
          variant: "destructive",
        });
        return false;
      }

      if (data.session) {
        const staffRole = await verifyStaffRole(data.session);
        if (!staffRole) {
          await supabase.auth.signOut();
          setUser(null);
          toast({
            title: "Access Denied",
            description: "Your account does not have staff privileges.",
            variant: "destructive",
          });
          return false;
        }

        setUser(toAuthUser(data.session, staffRole));
        toast({
          title: "Login Successful",
          description: `Welcome back (${staffRole === 'teacher' ? 'Teacher' : 'Super Admin'})!`,
        });
        return true;
      }

      return false;
    } catch (error) {
      console.error('Unexpected login error:', error);
      toast({
        title: "Login Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
      return false;
    }
  };

  const logout = async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      toast({
        title: "Logged Out",
        description: "You have been successfully logged out.",
      });
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
