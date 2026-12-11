# VISIONA_CONTEXT.md

Technical handoff and architecture reference for the **Visiona Education Academy** management web app, PWA, and Android Capacitor app. Everything documented below reflects what exists directly in this repository.

---

## 1. What the App Does

**Visiona Education Academy** (`Bagalkot, Karnataka`) is a coaching center management platform for 3rd–5th standard competitive entrance exams (**Navodaya, Sainik, Morarji, Kittur, RMS, and Alvas**). It serves three audiences from one codebase:

- **Public Website (`/` & `/results`):** Bilingual (English/Kannada) landing page with academy details, online admission inquiry form, vacation exam announcements, UPI/WhatsApp registration links, and a Hall of Achievers results gallery (static archive + dynamic Cloudflare R2-backed achievers).
- **Staff Portal (Super Admin & Teacher):** Role-separated management dashboard for admissions, student directory (ID cards, admit cards, PTM report card PDFs), fee collection & UPI verification, installment plans with due-date reminders, marks entry, homework assignments, timed mock tests (with JSON bulk import), physical OMR sheet printing & camera grading, student notice board, and Firebase push notifications.
- **Student Portal (`/student-login` & `/student-dashboard`):** Mobile-friendly portal where students/parents view their profile, notice board, fee balance & installment schedule, submit UPI UTR payments, open homework links, take timed mock tests, view exam marks & PTM report cards, access uploaded documents, and view the academy leaderboard.

---

## 2. Tech Stack

- **Frontend Framework:** React `18.3.1`, TypeScript `5.5.3`, Vite `7.3.8` (`@vitejs/plugin-react-swc`), `react-router-dom` `6.26.2`
- **UI & Styling:** Tailwind CSS `3.4.11` (Botanical Editorial theme in `src/index.css` & `tailwind.config.ts`), shadcn/ui + Radix UI primitives (`src/components/ui/*`), `lucide-react` `0.462.0`, `framer-motion` `12.38.0`
- **State & Data Fetching:** `@tanstack/react-query` `5.56.2`, React Contexts (`AuthContext`, `NotificationContext`, `ThemeContext`), `react-hook-form` + `zod` `4.6.7`
- **Backend & Database:** Supabase (`@supabase/supabase-js` `2.50.0`) — PostgreSQL + RLS + RPCs + Supabase Auth + Deno Edge Functions (`r2-storage`, `send-push`)
- **Object Storage:** Cloudflare R2 via `supabase/functions/r2-storage/index.ts` (S3-compatible AWS SigV4 presigned URLs), with fallback to Supabase Storage (`student-documents` bucket)
- **PDF, QR & Client Processing:** `jspdf` `4.2.1`, `html2canvas` `1.4.1`, `qrcode.react` `4.2.0`, HTML5 Canvas perspective-homography OMR scanner (`src/utils/omrScanner.ts`)
- **PWA & Mobile (Android):**
  - `vite-plugin-pwa` `2.0.0` (Workbox service worker generation)
  - Capacitor `7.4.4` (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`)
  - Native plugins: `@capacitor/filesystem` `7.1.9`, `@capacitor/share` `7.0.4`, `@capacitor/push-notifications` `7.0.7` (Firebase Cloud Messaging via `android/app/google-services.json`), `@capgo/capacitor-updater` `7.53.0` (self-hosted offline-capable OTA updates)
- **Web Hosting:** Netlify (`netlify.toml` SPA fallback redirect `/* -> /index.html`) with subdomain detection for `visionaedu.dpdns.org`, `students.visionaedu.dpdns.org`, and `admin.visionaedu.dpdns.org`

---

## 3. Folder Structure (Real Paths)

```text
d:\Visiona App\
├── .env                                # VITE_SUPABASE_URL & VITE_SUPABASE_PUBLISHABLE_KEY
├── capacitor.config.ts                 # appId: com.visiona.app, webDir: dist, CapacitorUpdater config
├── index.html                          # Google Fonts, SEO/OpenGraph tags, preload splash
├── netlify.toml                        # Build command + SPA redirect rules
├── package.json                        # Scripts & dependencies
├── tailwind.config.ts                  # Custom botanical tokens, fonts, animations
├── vite.config.ts                      # Vite + React SWC + PWA plugin config
├── android/                            # Native Android Capacitor project (Gradle 8.13, google-services.json)
├── ota/
│   ├── latest.json                     # Self-hosted OTA manifest (currently v1.0.8)
│   └── dist.zip                        # Zipped production dist/ bundle for Android OTA
├── public/
│   ├── favicon.ico, logo.png           # Academy logo & icon assets
│   ├── robots.txt, sitemap.xml         # SEO files for visionaedu.dpdns.org
│   └── lovable-uploads/                # Static landing images, payment QR, registration/location QRs
├── scripts/
│   ├── import-manual-students.mjs      # CLI script (`npm run import:students`) reading data/students.manual.json
│   └── package-ota.mjs                 # CLI script (`npm run ota:package`) to bump, build & zip ota/dist.zip
├── supabase/
│   ├── config.toml                     # Project ref `etfcwurzgcejycgkruuq`
│   ├── functions/
│   │   ├── r2-storage/index.ts         # Edge Function: R2 presigned upload/download & public achievers signing
│   │   └── send-push/index.ts          # Edge Function: FCM HTTP v1 push dispatch & due installment reminders
│   └── migrations/                     # 18 SQL migrations defining tables, RLS policies & RPCs
└── src/
    ├── App.tsx                         # Root providers, OTA update prompt dialog, subdomain/native routing
    ├── main.tsx                        # React entrypoint
    ├── index.css                       # CSS variables, botanical tokens, carousel keyframes
    ├── assets/results-nav/             # Static student achiever photos (imported via import.meta.glob)
    ├── config/academy.ts               # Academy name, Bagalkot address, contact numbers, academic year helper
    ├── contexts/
    │   ├── AuthContext.tsx             # Staff auth (`admin` | `teacher`), verifyStaffRole()
    │   ├── NotificationContext.tsx     # 7-day in-app notifications state + Realtime + local cache
    │   └── ThemeContext.tsx            # Light/dark mode toggle
    ├── hooks/
    │   ├── use-mobile.tsx
    │   ├── use-toast.ts
    │   └── useActiveTab.ts
    ├── integrations/supabase/
    │   ├── client.ts                   # Supabase browser client
    │   └── types.ts                    # Generated + extended Database types
    ├── pages/                          # 16 route pages (see Section 4)
    ├── components/                     # Feature components + shadcn ui/* primitives
    │   ├── AdminAchieversModal.tsx
    │   ├── AdminHomework.tsx
    │   ├── AdminInquiriesPanel.tsx
    │   ├── AdminLayout.tsx
    │   ├── AdminNoticeBoardPanel.tsx
    │   ├── AdminQuizManagement.tsx
    │   ├── BrandLoader.tsx
    │   ├── DashboardWhatsAppIntegration.tsx
    │   ├── FeeDetailsModal.tsx
    │   ├── FeeRemindersModal.tsx
    │   ├── FeesDashboard.tsx
    │   ├── FeesManagement.tsx
    │   ├── FloatingNavbar.tsx
    │   ├── InstallmentPlansModal.tsx
    │   ├── InstallPWAButton.tsx
    │   ├── MarksManagement.tsx
    │   ├── NavbarItem.tsx
    │   ├── PortalShell.tsx
    │   ├── ProtectedRoute.tsx
    │   ├── StudentDocuments.tsx
    │   ├── StudentFeeDetails.tsx
    │   ├── StudentHomework.tsx
    │   ├── StudentIdCard.tsx
    │   ├── StudentLeaderboard.tsx
    │   ├── StudentMarks.tsx
    │   ├── StudentProfile.tsx
    │   ├── StudentProtectedRoute.tsx
    │   ├── StudentQuiz.tsx
    │   ├── StudentSelector.tsx
    │   ├── StudentsSection.tsx
    │   ├── UPIPaymentSheet.tsx
    │   ├── WhatsAppMessaging.tsx
    │   ├── notifications/
    │   │   ├── AdminNotificationDialog.tsx
    │   │   └── StudentNotificationBell.tsx
    │   └── ui/                         # Radix/shadcn UI primitives + status-badge.tsx
    └── utils/
        ├── csvExport.ts                # CSV export via saveBlobFile
        ├── imageCompression.ts         # Client image resize/compression before upload
        ├── mobileDownload.ts           # Cross-platform file download (Blob on web, Filesystem+Share on Capacitor)
        ├── omrLayout.ts                # Shared A4 fiducial & bubble coordinates (25/50/100Q)
        ├── omrScanner.ts               # Canvas grayscale + 4-corner homography + bubble detection + key parser
        ├── omrSheetPdf.ts              # Printable Visiona OMR sheet PDF generator
        ├── otaUpdater.ts               # @capgo/capacitor-updater wrapper with jsDelivr + GitHub Raw mirrors
        ├── portalDomain.ts             # Subdomain detection (`student` | `admin` | `public`)
        ├── pushNotifications.ts        # @capacitor/push-notifications registration + send-push invoker
        ├── r2Storage.ts                # Client wrapper for r2-storage Edge Function + Supabase fallback
        ├── reportCardPdf.ts            # Consolidated PTM Progress Report Card PDF generator
        ├── safeStorage.ts              # Safe localStorage wrapper with in-memory fallback
        ├── studentCardsPdf.ts          # Student ID Card & Exam Admit Card PDF generators (with QR)
        └── upiUtils.ts                 # Institution settings loader & UPI URI helpers
```

---

## 4. All Pages and Routes

Defined in `src/App.tsx`:

| Route | Component | Access / Behavior |
|---|---|---|
| `/` | `MobileRoleSelection` (native Capacitor)<br>`StudentLogin` (`students.*` subdomain)<br>`Login` (`admin.*` subdomain)<br>`Landing` (public domain / localhost) | Dynamic entrypoint based on `Capacitor.isNativePlatform()` and `getPortalMode()` (`src/utils/portalDomain.ts`) |
| `/results` | `Results` (`src/pages/Results.tsx`) | Public Hall of Achievers (R2 dynamic achievers with exam filter + static `results-nav` archive + lightbox) |
| `/login` | `Login` (`src/pages/Login.tsx`) | Public staff login (email or mobile number + password) |
| `/student-login` | `StudentLogin` (`src/pages/StudentLogin.tsx`) | Public student login (10-digit mobile number + DOB) |
| `/student-dashboard` | `StudentDashboard` (`src/pages/StudentDashboard.tsx`) | Guarded by `StudentProtectedRoute` (validates `visiona_student_data` session < 30 days) |
| `/admin-dashboard` | `AdminDashboardHome` (`src/pages/AdminDashboardHome.tsx`) | Staff (`admin`, `teacher`) inside `ProtectedRoute` + `AdminLayout` |
| `/students` | `Students` (`src/pages/Students.tsx`) | Staff (`admin`, `teacher`) |
| `/marks` | `Marks` (`src/pages/Marks.tsx`) | Staff (`admin`, `teacher`) |
| `/documents` | `Documents` (`src/pages/Documents.tsx`) | Staff (`admin`, `teacher`) |
| `/homework` | `Homework` (`src/pages/Homework.tsx`) | Staff (`admin`, `teacher`) |
| `/quizzes` | `AdminQuizzes` (`src/pages/AdminQuizzes.tsx`) | Staff (`admin`, `teacher`) |
| `/omr-scanner` | `OmrScanner` (`src/pages/OmrScanner.tsx`) | Staff (`admin`, `teacher`) |
| `/admission` | `Admission` (`src/pages/Admission.tsx`) | **Super Admin only** (`allowedRoles={['admin']}`) |
| `/fees` | `Fees` (`src/pages/Fees.tsx`) | **Super Admin only** (`allowedRoles={['admin']}`) |
| `/settings` | `Settings` (`src/pages/Settings.tsx`) | **Super Admin only** (`allowedRoles={['admin']}`) |
| `*` | `NotFound` (`src/pages/NotFound.tsx`) | 404 fallback |

---

## 5. Admin Login — All Features

Staff users sign in at `/login` and operate inside `AdminLayout.tsx` (`PortalShell.tsx` with persistent desktop rail, tablet drawer, and floating mobile bottom bar). Role-gated items are hidden automatically for `teacher`:

### Shared Features (`admin` and `teacher`)
1. **Dashboard Home (`/admin-dashboard`, `AdminDashboardHome.tsx`):**
   - KPI cards (total student count, academy details, quick action shortcuts).
   - **Manage Achievers (`AdminAchieversModal.tsx`):** Upload student selection photos (compressed client-side and stored in R2 `achievers/`), set student name, exam, rank/score, and year for `/results` & Landing carousel, or delete entries.
   - **Pending Online Admission Inquiries (`AdminInquiriesPanel.tsx`):** View inquiries submitted from the Landing page, dismiss them, or **Approve & Admit** in one click (auto-generates `VA-YYYY-XXXX` admission number and inserts into `applications`).
   - **Student Notice Board (`AdminNoticeBoardPanel.tsx`):** Create notices (`Exam`, `Holiday`, `Syllabus`, `General`), target `All` or a specific class, pin/unpin to top, delete notices, and trigger Firebase push notifications (`send-push`).
2. **Student Directory (`/students`, `StudentsSection.tsx`):**
   - Search & filter students (`class`, `residency_type`), view full profile details, one-click Call / WhatsApp (`WhatsAppMessaging.tsx` / `DashboardWhatsAppIntegration.tsx`).
   - Generate & download **Student ID Card PDF** (`studentCardsPdf.ts`), **Exam Admit Card PDF** (`studentCardsPdf.ts`), and **Consolidated PTM Progress Report Card PDF** (`reportCardPdf.ts` combining `student_marks` + `student_quiz_results`).
   - Print/preview `StudentIdCard.tsx` with QR code.
3. **Marks Management (`/marks`, `MarksManagement.tsx`):**
   - Add, edit, and delete subject marks (`student_marks`) per student with test name, date, marks obtained, and total marks.
4. **Homework Management (`/homework`, `AdminHomework.tsx`):**
   - Create, edit, and delete homework assignments (`homework` table) with Google Drive links, targeted to a class or specific students; automatically sends Firebase push alerts on creation.
5. **Document Management (`/documents`, `Documents.tsx`):**
   - Upload student documents (previous marksheet, Aadhaar, income certificate, caste certificate, other) compressed client-side (`imageCompression.ts`) and stored in Cloudflare R2 (`r2Storage.ts`) or fallback storage, linked via `application_documents`.
6. **Quizzes & Mock Tests (`/quizzes`, `AdminQuizManagement.tsx`):**
   - Create external **Form Link** quizzes or native **Timed Mock Tests** (`exam_content` with `content_type = 'mock_test'`), with duration, single/multiple attempt lock, and inline question builder.
   - **Bulk JSON Import & Template Download:** Download sample JSON template (`visiona-mock-test-template.json`) and upload `.json` files to publish mock tests immediately.
   - **Mock Test Student Score Reports:** View all student mock test attempts (`student_quiz_results`) and export filtered results to CSV (`csvExport.ts`).
7. **OMR Sheet Scanner (`/omr-scanner`, `OmrScanner.tsx`):**
   - Download standardized printable A4 **25Q / 50Q / 100Q OMR Sheet PDFs** (`omrSheetPdf.ts`) with 4 black corner alignment squares.
   - Create/save/load reusable test answer keys (`omr_tests`) supporting `1:A, 2:B...` or `ABCD...` formats, with positive and negative marking.
   - Select student, scan sheet via **Live Camera (`getUserMedia`)** or photo upload, inspect visual bubble overlay (`green` = correct, `red` = wrong, `yellow` = ambiguous), tap-override any answer, and save directly into `student_marks`.
8. **Top-Bar Broadcast Notifications (`AdminNotificationDialog.tsx`):**
   - Send instant alerts to `notifications` (7-day in-app history + delete) **and** broadcast Firebase push notifications to all student Android apps.

### Super Admin Only (`role === 'admin'`)
9. **New Admission (`/admission`, `Admission.tsx`):**
   - Full multi-section student enrollment form (admission type/residency, personal details, parent details, dual contact numbers, address, academic info, exam selection, photo upload to R2, fee/payment fields) creating records in `applications` + `student_fees`.
10. **Fees & Installments (`/fees`, `FeesManagement.tsx`, `FeesDashboard.tsx`, `FeeDetailsModal.tsx`):**
    - Fee collection KPIs, search & payment status filters (`not_set`, `pending`, `partial`, `paid`), per-student fee editing & payment verification (`pending_verification` -> `verified` / `rejected`), receipt number tracking, and CSV export.
    - **Pending Fee Reminders (`FeeRemindersModal.tsx`):** English/Kannada WhatsApp reminder generator + instant Firebase push per student.
    - **Installment Plans & Auto-Reminders (`InstallmentPlansModal.tsx`):** Auto-split pending fees into `2 / 3 / 4 / 6` installments or custom rows (`fee_installments`), track `overdue` / `pending` / `paid`, mark paid, send per-installment push reminders, or trigger **Run Due Auto-Reminders** (`send-push` `process_due_installments`).
11. **Settings (`/settings`, `Settings.tsx`):**
    - Configure `institution_settings` (merchant name, UPI ID, phone, address, optional R2 bucket name) and manage staff/admin records in `authorized_users` (add/view/remove staff).

---

## 6. Student Login — All Features

Students sign in at `/student-login` and land on `/student-dashboard` (`StudentDashboard.tsx`), organized into 6 navigation tabs (`profile`, `fees`, `quiz`, `homework`, `marks`, `documents`) plus top-bar `StudentNotificationBell.tsx` and Android FCM token registration:

1. **Dashboard Home (`profile` tab in `StudentDashboard.tsx` & `StudentProfile.tsx`):**
   - Summary KPI cards (Total/Paid Fees, active Notice Board count), Student Profile details, **Notice Board** (pinned & class-filtered `announcements` + `notifications` alerts), and **Student Leaderboard (`StudentLeaderboard.tsx`)** via `get_student_leaderboard()` RPC.
2. **Fees & Installments (`fees` tab, `StudentFeeDetails.tsx` & `UPIPaymentSheet.tsx`):**
   - Displays total, paid, and pending fees, **Installment Schedule** (`fee_installments` with `Paid` / `Upcoming` / `Overdue` badges and due dates), payment history with verification status, and **Pay via UPI** flow allowing students/parents to submit a UTR/transaction reference (`fee_payments` as `pending_verification`).
3. **Quizzes & Timed Mock Tests (`quiz` tab, `StudentQuiz.tsx`):**
   - Access external form links and native **Timed Mock Tests** with live countdown timer, question navigation, auto-submit on timeout, 1-attempt lock enforcement (when configured), immediate score breakdown, and persistence to `student_quiz_results` (+ auto-sync into `student_marks` via DB trigger).
4. **Homework (`homework` tab, `StudentHomework.tsx`):**
   - View class-targeted and individual homework assignments (`homework`) with direct Google Drive links.
5. **Exam Results & Report Cards (`marks` tab, `StudentMarks.tsx`):**
   - View subject test marks (`student_marks`) and synced mock test scores, plus download the **Consolidated PTM Report Card PDF** (`reportCardPdf.ts`).
6. **Document Vault (`documents` tab, `StudentDocuments.tsx`):**
   - View and download uploaded student documents (`application_documents` signed via `r2-storage` / Supabase Storage).

---

## 7. Database Tables, Models & RPC Functions

From `src/integrations/supabase/types.ts` and `supabase/migrations/`:

### Tables
- **`applications`:** Core student records (`id`, `admission_number`, `admission_type`, `residency_type`, `full_name`, `date_of_birth`, `gender`, `class`, `current_school`, `aadhaar_number`, `father_name`, `mother_name`, `father_occupation`, `mother_occupation`, `contact_number`, `second_contact_number`, `email`, `sats_number`, `street_address`, `city`, `state`, `pin_code`, `last_year_percentage`, `category`, `exams_preparing_for`, `payment_mode`, `transaction_id`, `amount_paid`, `photo_url`, `created_at`, `updated_at`).
- **`authorized_users`:** Staff roles & lookup (`id`, `name`, `mobile_number`, `password`, `role` `'admin' | 'teacher'`, `is_active`, `email` added in `20261207010000`, `created_at`).
- **`achievers`:** Dynamic gallery items (`id`, `student_name`, `exam_name`, `rank_or_score`, `year`, `image_path`, `is_active`, `created_by`, `created_at`).
- **`admission_inquiries`:** Landing page leads (`id`, `student_name`, `parent_name`, `contact_number`, `current_class`, `target_exam`, `residency_type`, `city`, `notes`, `status`, `created_at`).
- **`announcements`:** Student notice board (`id`, `title`, `message`, `category`, `target_class`, `is_pinned`, `is_active`, `created_by`, `created_at`).
- **`application_documents`:** Uploaded student files (`id`, `application_id` -> `applications.id`, `document_type`, `file_name`, `file_path`, `created_at`).
- **`device_push_tokens`:** Android FCM tokens (`id`, `token`, `platform`, `role`, `student_id` -> `applications.id`, `student_class`, `user_id`, `updated_at`).
- **`exam_content`:** Quizzes, mock tests, and exam links (`id`, `title`, `content_type`, `subject`, `target_class`, `target_student_id`, `data` JSONB, `exam_type`, `language`, `topic`, `year`, `created_at`, `updated_at`).
- **`fee_installments`:** Scheduled student installments (`id`, `application_id` -> `applications.id`, `installment_number`, `title`, `amount_due`, `paid_amount`, `due_date`, `status` `'pending' | 'paid' | 'overdue'`, `last_reminded_at`, `created_at`, `updated_at`).
- **`fee_payments`:** Individual fee transactions (`id`, `student_fee_id` -> `student_fees.id`, `payment_amount`, `payment_date`, `payment_method`, `payment_status`, `submitted_utr`, `transaction_id`, `receipt_number`, `verification_status`, `verified_by`, `verified_at`, `rejection_reason`, `notes`, `created_at`).
- **`homework`:** Assignments (`id`, `title`, `subject`, `description`, `google_drive_link`, `assigned_to_class`, `assigned_to_students`, `assigned_by`, `created_at`, `updated_at`).
- **`institution_settings`:** Academy & UPI config (`id`, `merchant_name`, `upi_id`, `phone`, `address`, `r2_bucket`, `created_at`, `updated_at`). *(Note: `r2_bucket` is read/written in `Settings.tsx` via `institution_settings`.)*
- **`notifications`:** Broadcast/targeted 7-day alerts (`id`, `message`, `filter_type`, `filter_value`, `sender_id`, `created_at`).
- **`omr_tests`:** Reusable OMR keys (`id`, `test_name`, `subject`, `total_questions` `25 | 50 | 100`, `marks_per_question`, `negative_marks`, `answer_key` JSONB, `created_by`, `created_at`).
- **`student_fees`:** Master fee balance per student (`id`, `application_id` -> `applications.id`, `total_fees`, `paid_amount`, `pending_amount`, `payment_status`, `fee_category`, `fee_breakdown`, `paid_date`, `created_at`, `updated_at`).
- **`student_marks`:** Subject & synced mock test marks (`id`, `student_id` -> `applications.id`, `subject`, `test_name`, `test_date`, `marks_obtained`, `total_marks`, `created_at`, `updated_at`).
- **`student_quiz_results`:** Attempted mock test scores (`id`, `student_id`, `content_id`, `exam_type`, `language`, `quiz_data`, `score`, `total_questions`, `attempt_number`, `created_at`).

### Key RPC Functions
- `get_staff_role()` -> `'admin' | 'teacher' | null`
- `is_admin_user()` -> `boolean` (true for both `'admin'` and `'teacher'`)
- `is_super_admin()` -> `boolean` (true only for `'admin'`, defined in `20261207000000_roles_achievers_inquiries.sql`)
- `check_is_admin()` -> `boolean`
- `staff_email_by_mobile(input_mobile)` -> `string | null` (resolves staff email from `authorized_users` / `auth.users`)
- `student_login_lookup(input_mobile, input_dob)` -> matching student row(s)
- `get_student_leaderboard()` -> `{ id, full_name, class, total_score }[]`
- `register_device_push_token(p_token, p_platform, p_role, p_student_id, p_student_class)` -> `void`

---

## 8. Login / Auth Flow

### Staff (`admin` & `teacher`)
1. User enters **Email or Mobile Number** + **Password** in `src/pages/Login.tsx`.
2. If the input has no `@`, `Login.tsx` calls `supabase.rpc('staff_email_by_mobile', { input_mobile })` (falling back to `<digits>@staff.visiona.edu`).
3. `AuthContext.login(email, password)` calls `supabase.auth.signInWithPassword({ email, password })`.
4. `verifyStaffRole(session)` checks JWT `app_metadata.role` first, otherwise calls `supabase.rpc('get_staff_role')` (2s timeout, with fallback to `is_admin_user()`). If neither `'admin'` nor `'teacher'`, it signs out and rejects login.
5. `ProtectedRoute.tsx` enforces authentication and optional `allowedRoles` (e.g. `['admin']` for `/admission`, `/fees`, `/settings`), redirecting unauthorized teachers to `/admin-dashboard`.
6. **Important implementation detail (`AuthContext.tsx`):** `onAuthStateChange` is kept strictly synchronous (no `await supabase.*` inside the listener) to avoid `supabase-js` v2 auth-lock deadlocks.

### Students
1. Student/parent enters **10-digit mobile number** (`^[6-9]\d{9}$`) and **Date of Birth (`YYYY-MM-DD`)** in `src/pages/StudentLogin.tsx`.
2. Calls `supabase.rpc('student_login_lookup', { input_mobile, input_dob })` (falling back to querying `applications` directly if the RPC isn't present).
3. Stores the student profile + `_sessionTs` in `safeStorage` under `visiona_student_data` and navigates to `/student-dashboard`.
4. `StudentProtectedRoute.tsx` checks `visiona_student_data` validity and expires sessions after 30 days (`MAX_STUDENT_SESSION_AGE_MS`).
5. **No Supabase Auth JWT is issued for students**; student queries use the Supabase `anon` key alongside RLS policies.

---

## 9. What Is Working & What Is Incomplete / Needs Attention

### Working / Implemented in Code
- Full web app, PWA (`vite-plugin-pwa`), and Capacitor 7 Android wrapper (`android/`).
- Staff & Student logins, Teacher vs Super Admin role separation, mobile-number staff login (`Login.tsx`).
- Admissions, student directory, PDF generators (ID Card, Admit Card, Consolidated PTM Report Card, Printable OMR Sheets), CSV exports, and native Android file sharing (`mobileDownload.ts`).
- Fees management, UPI UTR verification workflow, WhatsApp reminders, and Installment Plans (`InstallmentPlansModal.tsx`, `StudentFeeDetails.tsx`).
- Homework, Marks, Quizzes & Timed Mock Tests (JSON bulk import, 1-attempt lock, auto-sync to `student_marks`).
- Physical OMR Sheet Camera Scanner (`OmrScanner.tsx` + `omrScanner.ts`).
- Notice Board (`announcements`), R2 Achievers Gallery (`r2-storage`), Admission Inquiries (`admission_inquiries`).
- Firebase Push Notifications (`@capacitor/push-notifications` + `supabase/functions/send-push` — verified live `200 OPTIONS` / `401` on `etfcwurzgcejycgkruuq.supabase.co`).
- Self-hosted Android OTA updater (`otaUpdater.ts` with jsDelivr CDN + GitHub Raw fallback, live version badge, and Update & Restart dialog).
- `FeesManagement.tsx` infinite render loop fixed (`EMPTY_STUDENTS` + `useMemo`), and TypeScript checks (`tsc -p tsconfig.app.json --noEmit --noUnusedLocals` & `tsconfig.node.json`) pass with exit code `0`.

### Incomplete, Manual-Setup Dependent, or Architectural Caveats
1. **Unlinked Supabase CLI & Manual Migrations:** `supabase/` is not linked via `supabase link` for CLI deploys; SQL migrations in `supabase/migrations/` (especially newer ones like `20261209000000_omr_tests.sql` and `20261209010000_push_and_installments.sql`) must be executed in the Supabase SQL Editor if not yet applied.
2. **Automatic Installment Cron Not Scheduled in SQL:** `send-push` implements `action: "process_due_installments"` (with `x-cron-secret` support) and can be triggered manually via **Run Due Auto-Reminders** in `InstallmentPlansModal.tsx`, but no `pg_cron` job or external scheduler is committed in `supabase/migrations/`.
3. **Subdomain DNS / Netlify Setup:** `students.visionaedu.dpdns.org` and `admin.visionaedu.dpdns.org` routing is coded in `src/utils/portalDomain.ts` + `src/App.tsx`, and requires matching CNAME records + Netlify domain aliases to be active externally.
4. **Student Session Model (`anon` RLS):** Because students do not receive a Supabase Auth JWT, student-facing tables rely on `anon` RLS access rather than per-user JWT row ownership.
5. **Web Push / Background WhatsApp:** Firebase push targets native Android (`Capacitor.isNativePlatform()`); web browsers do not register FCM tokens. Automated WhatsApp sending without user click is not integrated (WhatsApp reminders open `wa.me` links).
6. **APK vs OTA Drift:** Root `ota/latest.json` is at `1.0.8` (contains the notification Sent History fix and ID card text removal), while the local working tree has the `FeesManagement.tsx` fix after `1.0.8` (not yet packaged/pushed). Native Android changes (`AndroidManifest.xml`, `build.gradle`, plugins) require rebuilding the APK (`assembleRelease`), while web-only changes can ship via `npm run ota:package`.
7. **Removed / Intentionally Absent:** Attendance tracking was explicitly removed (`20260412113000_remove_attendance_table.sql`).

---

## 10. How to Run It

### Prerequisites
- Node.js + npm
- `.env` in project root with:
  ```env
  VITE_SUPABASE_URL=<your-supabase-url>
  VITE_SUPABASE_PUBLISHABLE_KEY=<your-supabase-anon-key>
  ```
- *(For Android builds)* Android SDK + Java/JDK (`android/gradlew.bat` uses Gradle `8.13`) and `android/app/google-services.json`.

### Commands
- **Install dependencies:**
  ```powershell
  npm install
  ```
- **Run local dev server:**
  ```powershell
  npm run dev
  ```
- **Type-check:**
  ```powershell
  npx tsc -p tsconfig.app.json --noEmit --noUnusedLocals
  npx tsc -p tsconfig.node.json --noEmit
  ```
- **Lint:**
  ```powershell
  npm run lint
  ```
- **Build web / PWA bundle (`dist/`):**
  ```powershell
  npm run build
  ```
- **Package Android OTA update (`ota/dist.zip` + `ota/latest.json`):**
  ```powershell
  npm run ota:package
  # or specify version & notes:
  npm run ota:package -- 1.0.9 "Release notes"
  ```
- **Sync Capacitor & build Android release APK:**
  ```powershell
  npx cap sync android
  cd android; .\gradlew.bat assembleRelease --no-daemon
  # Output: android\app\build\outputs\apk\release\app-release.apk
  ```
- **Bulk import manual student JSON (`data/students.manual.json`):**
  ```powershell
  npm run import:students
  ```
