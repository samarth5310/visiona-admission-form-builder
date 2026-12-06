# Security Documentation - Visiona Education Academy

## Overview
This document summarizes the authentication, authorization, and data protection controls implemented in the Visiona Education Academy application.

## Authentication & Authorization

### 1. Admin Authentication
- **Supabase Auth**: Admins sign in with email and password via `supabase.auth.signInWithPassword`.
- **Role Verification**: `AuthContext` verifies admin authorization via the `is_admin_user()` database RPC (`SECURITY DEFINER`), backed by `public.authorized_users` and JWT `app_metadata`. Non-admin sessions are signed out automatically.
- **Route Protection**: Admin routes are wrapped in `ProtectedRoute`, requiring an active session with `role === 'admin'`.

### 2. Student Portal Access
- **Minimal-PII Lookup**: `StudentLogin` calls `student_login_lookup(input_mobile)` to retrieve only non-sensitive student profile fields (`id`, `admission_number`, `full_name`, `class`, `father_name`, `contact_number`, `second_contact_number`, `email`), excluding sensitive fields such as Aadhaar numbers and residential addresses.
- **Route Protection**: `/student-dashboard` is wrapped in `StudentProtectedRoute` to validate the stored student session before rendering.

## Database Security (RLS)

- **Admin-Only Writes**: Mutations across `applications`, `application_documents` (updates/deletes and privileged document types), `exam_content`, `homework`, `institution_settings`, `student_fees`, `student_marks`, `student_quiz_results` (updates/deletes), and `notifications` require `public.is_admin_user()`.
- **Fee Payment Verification**: Anonymous student payment submissions to `fee_payments` are constrained by RLS to `payment_method = 'upi'`, `verification_status = 'pending_verification'`, and null verifier metadata (`verified_by IS NULL`, `verified_at IS NULL`). Only verified admins can approve/reject payments.
- **Restricted `authorized_users`**: Direct table access to `public.authorized_users` is denied by RLS (`USING (false)`). Role checks run inside `SECURITY DEFINER` functions with `SET search_path = public`.

## Operational Recommendations

1. Apply all migrations in `supabase/migrations/` (including `20261206000000_fix_rls_documents_and_admin_checks.sql`) to your Supabase project.
2. Ensure every admin account in `auth.users` has `app_metadata.role = 'admin'` (or a matching `id` with `role = 'admin'` in `public.authorized_users`).
3. Keep `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` configured in `.env` (never commit service-role keys to frontend code).
4. Review Storage bucket policies on `application-documents` to ensure uploads and reads align with your privacy requirements.
