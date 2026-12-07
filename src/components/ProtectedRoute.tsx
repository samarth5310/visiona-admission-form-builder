import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import BrandLoader from '@/components/BrandLoader';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: Array<'admin' | 'teacher'>;
}

const ProtectedRoute = ({
  children,
  allowedRoles = ['admin', 'teacher'],
}: ProtectedRouteProps) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <BrandLoader fullScreen label="Verifying session…" />;
  }

  if (!user || (user.role !== 'admin' && user.role !== 'teacher')) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/admin-dashboard" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
