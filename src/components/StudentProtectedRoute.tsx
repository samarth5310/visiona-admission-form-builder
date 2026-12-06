import React from 'react';
import { Navigate } from 'react-router-dom';
import { safeStorage } from '@/utils/safeStorage';

interface StudentProtectedRouteProps {
  children: React.ReactNode;
}

const MAX_STUDENT_SESSION_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Guards student-only routes by validating the stored student session payload and age.
 */
const StudentProtectedRoute = ({ children }: StudentProtectedRouteProps) => {
  const raw = safeStorage.getItem('visiona_student_data');

  if (!raw) {
    return <Navigate to="/student-login" replace />;
  }

  try {
    const parsed = JSON.parse(raw);
    const hasValidIdentity =
      parsed &&
      typeof parsed.id === 'string' &&
      parsed.id.trim().length > 0 &&
      typeof parsed.contact_number === 'string' &&
      parsed.contact_number.trim().length > 0;

    const isExpired =
      typeof parsed?._sessionTs === 'number' &&
      Date.now() - parsed._sessionTs > MAX_STUDENT_SESSION_AGE_MS;

    if (!hasValidIdentity || isExpired) {
      safeStorage.removeItem('visiona_student_data');
      return <Navigate to="/student-login" replace />;
    }
  } catch {
    safeStorage.removeItem('visiona_student_data');
    return <Navigate to="/student-login" replace />;
  }

  return <>{children}</>;
};

export default StudentProtectedRoute;
