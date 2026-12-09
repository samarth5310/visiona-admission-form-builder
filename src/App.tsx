import { lazy, Suspense, useEffect, useState } from 'react';
import { Toaster } from "@/components/ui/toaster";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { initOtaUpdater, applyPendingOtaUpdate, OtaUpdateReady } from "@/utils/otaUpdater";
import { getPortalMode } from "@/utils/portalDomain";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Capacitor } from '@capacitor/core';
import { AuthProvider } from "@/contexts/AuthContext";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import StudentProtectedRoute from "@/components/StudentProtectedRoute";
import AdminLayout from "@/components/AdminLayout";
import BrandLoader from "@/components/BrandLoader";

const Landing = lazy(() => import("./pages/Landing"));
const MobileRoleSelection = lazy(() => import("./pages/MobileRoleSelection"));
const Results = lazy(() => import("./pages/Results"));
const Login = lazy(() => import("./pages/Login"));
const StudentLogin = lazy(() => import("./pages/StudentLogin"));
const StudentDashboard = lazy(() => import("./pages/StudentDashboard"));
const AdminDashboardHome = lazy(() => import("./pages/AdminDashboardHome"));
const Students = lazy(() => import("./pages/Students"));
const Admission = lazy(() => import("./pages/Admission"));
const Marks = lazy(() => import("./pages/Marks"));
const Fees = lazy(() => import("./pages/Fees"));
const Documents = lazy(() => import("./pages/Documents"));
const Homework = lazy(() => import("./pages/Homework"));
const AdminQuizzes = lazy(() => import("./pages/AdminQuizzes"));
const OmrScanner = lazy(() => import("./pages/OmrScanner"));
const Settings = lazy(() => import("./pages/Settings"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
      staleTime: 60 * 1000,
      gcTime: 10 * 60 * 1000,
    },
  },
});

const RouteFallback = () => <BrandLoader fullScreen label="Loading Visiona…" />;

const App: React.FC = () => {
  const isNative = Capacitor.isNativePlatform();
  const portalMode = getPortalMode();
  const [otaPrompt, setOtaPrompt] = useState<OtaUpdateReady | null>(null);
  const [applyingOta, setApplyingOta] = useState(false);

  useEffect(() => {
    if (portalMode === 'student') {
      document.title = 'Visiona Student Portal — Visiona Education Academy';
    } else if (portalMode === 'admin') {
      document.title = 'Visiona Staff & Admin Portal — Visiona Education Academy';
    } else {
      document.title = 'Visiona Education Academy';
    }
  }, [portalMode]);

  useEffect(() => {
    void initOtaUpdater((info) => {
      setOtaPrompt(info);
    });
  }, []);

  const handleApplyOtaNow = async () => {
    if (!otaPrompt) return;
    setApplyingOta(true);
    try {
      await applyPendingOtaUpdate(otaPrompt.bundleId);
    } finally {
      setApplyingOta(false);
    }
  };

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <Toaster />
          <Dialog open={Boolean(otaPrompt)} onOpenChange={(open) => !open && setOtaPrompt(null)}>
            <DialogContent className="w-[calc(100vw-2rem)] max-w-sm rounded-[16px]">
              <DialogHeader>
                <DialogTitle>Update Ready (v{otaPrompt?.version})</DialogTitle>
                <DialogDescription>
                  {otaPrompt?.notes
                    ? `${otaPrompt.notes}. Restart now to apply the latest update.`
                    : 'A newer version of Visiona has been downloaded. Restart now to apply it.'}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="flex-row justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setOtaPrompt(null)}>
                  Later
                </Button>
                <Button type="button" disabled={applyingOta} onClick={() => void handleApplyOtaNow()}>
                  {applyingOta ? 'Updating…' : 'Update & Restart'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <AuthProvider>
            <NotificationProvider>
              <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <Suspense fallback={<RouteFallback />}>
                  <Routes>
                    <Route
                      path="/"
                      element={
                        isNative ? (
                          <MobileRoleSelection />
                        ) : portalMode === 'student' ? (
                          <StudentLogin />
                        ) : portalMode === 'admin' ? (
                          <Login />
                        ) : (
                          <Landing />
                        )
                      }
                    />
                    <Route path="/results" element={<Results />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/student-login" element={<StudentLogin />} />
                    <Route
                      path="/student-dashboard"
                      element={
                        <StudentProtectedRoute>
                          <StudentDashboard />
                        </StudentProtectedRoute>
                      }
                    />

                    {/* Admin Routes */}
                    <Route element={
                      <ProtectedRoute>
                        <AdminLayout />
                      </ProtectedRoute>
                    }>
                      <Route path="/admin-dashboard" element={<AdminDashboardHome />} />
                      <Route
                        path="/admission"
                        element={
                          <ProtectedRoute allowedRoles={['admin']}>
                            <Admission />
                          </ProtectedRoute>
                        }
                      />
                      <Route path="/students" element={<Students />} />
                      <Route path="/marks" element={<Marks />} />
                      <Route
                        path="/fees"
                        element={
                          <ProtectedRoute allowedRoles={['admin']}>
                            <Fees />
                          </ProtectedRoute>
                        }
                      />
                      <Route path="/documents" element={<Documents />} />
                      <Route path="/homework" element={<Homework />} />
                      <Route path="/quizzes" element={<AdminQuizzes />} />
                      <Route path="/omr-scanner" element={<OmrScanner />} />
                      <Route
                        path="/settings"
                        element={
                          <ProtectedRoute allowedRoles={['admin']}>
                            <Settings />
                          </ProtectedRoute>
                        }
                      />
                    </Route>

                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </NotificationProvider>
          </AuthProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
