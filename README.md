# Visiona Education Academy Management System

A React, Vite, Capacitor, and Supabase application for managing student admissions, fees, UPI payment verification, homework, marks, quizzes, and notices.

## Security Features

- **Supabase Auth (Admin)**: Administrators authenticate with email/password via Supabase Auth and are verified against `is_admin_user()` (`authorized_users` / JWT role).
- **Row Level Security (RLS)**: Database write operations and administrative tables are guarded via Supabase RLS policies.
- **Scoped Student Lookup**: Student portal login uses `student_login_lookup` to return minimal non-sensitive profile metadata.
- **Payment Verification**: Student UPI submissions enter `fee_payments` as `pending_verification` and only count toward cleared fees once verified by an admin.

## Quick Start

### Prerequisites
- Node.js 18+
- npm 8+
- Supabase project

### Installation

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Environment Setup**
   Create `.env` with your Supabase credentials:
   ```bash
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
   ```

3. **Start development server**
   ```bash
   npm run dev
   ```

## Available Scripts

```bash
npm run dev              # Start development server
npm run build            # Build for production
npm run build:dev        # Build in development mode
npm run preview          # Preview production build
npm run lint             # Run ESLint
npm run import:students  # Import manual student records
```

## Features

- **Admin Portal**: Admissions, student directory, residential status, fee breakdown & UPI verification, receipts (PDF), homework, marks, documents, quizzes, and broadcast/targeted notices.
- **Student Portal**: Mobile-number login, dashboard & leaderboard, fee details with UPI QR/intent payment & UTR submission, homework links, marks/performance breakdown, and quizzes.
- **Mobile & PWA**: Configured with `vite-plugin-pwa` for web and `@capacitor/android` (`com.visiona.app`) for Android builds.
