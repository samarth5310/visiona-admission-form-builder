import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, Menu, Moon, RefreshCw, Sun, X } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import {
  BUILTIN_BUNDLE_VERSION,
  getActiveOtaVersion,
  checkForOtaUpdate,
  applyPendingOtaUpdate,
} from '@/utils/otaUpdater';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import FloatingNavbar from '@/components/FloatingNavbar';
import type { NavbarItemType } from '@/components/NavbarItem';
import { useTheme } from '@/contexts/ThemeContext';

interface PortalShellProps {
  role: 'admin' | 'student';
  items: NavbarItemType[];
  activeId: string;
  onNavChange: (id: string) => void;
  userName: string;
  userSubtitle: string;
  headerActions?: React.ReactNode;
  transitionKey: string;
  children: React.ReactNode;
}

const PortalShell: React.FC<PortalShellProps> = ({
  role,
  items,
  activeId,
  onNavChange,
  userName,
  userSubtitle,
  headerActions,
  transitionKey,
  children,
}) => {
  const { isDarkMode, toggleTheme } = useTheme();
  const { toast } = useToast();
  const [tabletDrawerOpen, setTabletDrawerOpen] = useState(false);
  const [appVersion, setAppVersion] = useState(BUILTIN_BUNDLE_VERSION);
  const [checkingOta, setCheckingOta] = useState(false);

  useEffect(() => {
    void getActiveOtaVersion().then(setAppVersion);
  }, []);

  const handleCheckUpdate = async () => {
    setCheckingOta(true);
    try {
      const res = await checkForOtaUpdate();
      setAppVersion(res.activeVersion);
      if (res.status === 'downloaded' && res.bundleId) {
        toast({ title: `Applying v${res.latestVersion}…` });
        await applyPendingOtaUpdate(res.bundleId);
      } else if (res.status === 'up-to-date') {
        toast({ title: 'Up to date', description: `Running v${res.activeVersion}` });
      } else if (res.status === 'error') {
        toast({ title: 'Update check failed', description: res.error, variant: 'destructive' });
      }
    } finally {
      setCheckingOta(false);
    }
  };

  const navLinks = items.filter((item) => item.id !== 'logout');
  const logoutItem = items.find((item) => item.id === 'logout');
  const initials = (userName || (role === 'admin' ? 'A' : 'S')).trim().charAt(0).toUpperCase();

  const handleSelectNav = (id: string) => {
    setTabletDrawerOpen(false);
    onNavChange(id);
  };

  const renderRailContent = (onClose?: () => void) => (
    <div className="flex h-full flex-col justify-between p-4 overflow-y-auto scrollbar-hide">
      <div className="space-y-6">
        {/* Brand Block */}
        <div className="flex items-center justify-between gap-3 px-2 pt-1">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="Visiona Academy"
              className="h-10 w-10 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <p className="font-headline text-lg leading-tight text-on-surface truncate">
                Visiona
              </p>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wide ${
                  role === 'admin'
                    ? 'bg-tertiary-container text-tertiary-on-container'
                    : 'bg-primary-container text-primary-on-container'
                }`}
              >
                {role === 'admin' ? 'Admin Portal' : 'Student Portal'}
              </span>
            </div>
          </div>

          {onClose && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="lg:hidden rounded-DEFAULT"
            >
              <X className="h-5 w-5" />
            </Button>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label={`${role} navigation`} className="space-y-1">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-DEFAULT text-sm font-bold transition-colors duration-100 ease-out ${
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Account & Sign Out */}
      <div className="space-y-3 border-t border-outline-variant pt-4">
        <div className="flex items-center gap-3 rounded-md border border-outline-variant bg-surface-container-lowest dark:bg-surface-container p-2.5">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
              role === 'admin'
                ? 'bg-tertiary text-tertiary-foreground'
                : 'bg-primary text-primary-foreground'
            }`}
          >
            {initials}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-on-surface">{userName}</p>
            <p className="truncate text-xs text-on-surface-variant">{userSubtitle}</p>
          </div>
        </div>

        <div className="flex items-center justify-between px-1 pb-2 text-[11px] font-numeric text-on-surface-variant">
          <span>App v{appVersion}</span>
          {Capacitor.isNativePlatform() && (
            <button
              type="button"
              disabled={checkingOta}
              onClick={() => void handleCheckUpdate()}
              className="inline-flex items-center gap-1 text-primary hover:underline disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${checkingOta ? 'animate-spin' : ''}`} />
              {checkingOta ? 'Checking' : 'Check update'}
            </button>
          )}
        </div>

        {logoutItem && (
          <Button
            variant="outline"
            onClick={() => handleSelectNav('logout')}
            className="w-full justify-start gap-2.5 border-outline-variant text-destructive hover:bg-destructive-container hover:text-destructive-on-container"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 flex overflow-hidden bg-surface text-on-surface transition-colors duration-150">
      {/* Desktop Persistent Left Rail (>= 1024px) */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-outline-variant bg-surface-container-low dark:bg-surface-container-lowest">
        {renderRailContent()}
      </aside>

      {/* Tablet Collapsible Drawer (768px–1023px) */}
      <AnimatePresence>
        {tabletDrawerOpen && (
          <div className="fixed inset-0 z-50 hidden md:flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setTabletDrawerOpen(false)}
              className="fixed inset-0 bg-black/60"
            />
            <motion.aside
              initial={{ x: -256 }}
              animate={{ x: 0 }}
              exit={{ x: -256 }}
              transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
              className="relative z-10 flex h-full w-64 flex-col border-r border-outline-variant bg-surface-container-low dark:bg-surface-container-lowest shadow-sheet"
            >
              {renderRailContent(() => setTabletDrawerOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex flex-1 flex-col h-full min-w-0 overflow-hidden">
        {/* Sticky Top Utility Bar (64px + safe-area) */}
        <header className="botanical-surface-header flex-none min-h-16 flex items-center justify-between px-4 md:px-5 lg:px-6 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[env(safe-area-inset-top)] z-20">
          <div className="flex items-center gap-3 min-w-0">
            {/* Tablet drawer trigger */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTabletDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="hidden md:inline-flex lg:hidden rounded-DEFAULT"
            >
              <Menu className="h-5 w-5" />
            </Button>

            {/* Mobile & Tablet compact brand */}
            <div className="flex items-center gap-2.5 lg:hidden min-w-0">
              <img src="/logo.png" alt="Visiona" className="h-8 w-8 shrink-0 object-contain" />
              <div className="min-w-0">
                <span className="font-headline text-base font-bold text-on-surface truncate block leading-tight">
                  Visiona{' '}
                  <span className={role === 'admin' ? 'text-tertiary' : 'text-primary'}>
                    {role === 'admin' ? 'Admin' : 'Student'}
                  </span>
                </span>
              </div>
            </div>

            {/* Desktop active section breadcrumb */}
            <div className="hidden lg:flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                {role === 'admin' ? 'Academy Administration' : 'Student Workspace'}
              </span>
              <span className="text-outline-variant">/</span>
              <span className="text-sm font-bold text-on-surface">
                {items.find((i) => i.id === activeId)?.label || 'Overview'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="h-9 w-9 rounded-full border-outline-variant bg-surface-container-lowest dark:bg-surface-container hover:bg-surface-container-high"
            >
              {isDarkMode ? (
                <Sun className="h-4 w-4 text-warning" />
              ) : (
                <Moon className="h-4 w-4 text-on-surface-variant" />
              )}
            </Button>

            {headerActions}

            <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-outline-variant">
              <div className="text-right">
                <p className="text-sm font-bold leading-none text-on-surface">{userName}</p>
                <p className="text-xs text-on-surface-variant mt-0.5">{userSubtitle}</p>
              </div>
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  role === 'admin'
                    ? 'bg-tertiary text-tertiary-foreground'
                    : 'bg-primary text-primary-foreground'
                }`}
              >
                {initials}
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Content Area */}
        <main className="flex-1 overflow-y-auto pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
          <div className="mx-auto w-full max-w-[1280px] px-4 md:px-5 lg:px-6 py-5 md:py-6 pb-[max(7rem,env(safe-area-inset-bottom))] md:pb-8">
            <motion.div
              key={transitionKey}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14, ease: [0.2, 0, 0, 1] }}
            >
              {children}
            </motion.div>
          </div>
        </main>
      </div>

      {/* Mobile Floating Pill Nav (< 768px) */}
      <div className="md:hidden">
        <FloatingNavbar
          role={role}
          items={items}
          activeId={activeId}
          isDarkMode={isDarkMode}
          onChange={onNavChange}
        />
      </div>
    </div>
  );
};

export default PortalShell;
