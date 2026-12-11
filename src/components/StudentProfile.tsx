import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { User, Users, MapPin, GraduationCap, FileText, Home } from 'lucide-react';

interface StudentProfileProps {
  studentData: Record<string, any> | null;
}

const show = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) return value.length ? value.join(', ') : '—';
  return String(value);
};

const formatDate = (value: unknown): string => {
  if (!value) return '—';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const Field = ({ label, value, mono }: { label: string; value: unknown; mono?: boolean }) => (
  <div className="min-w-0">
    <p className="text-label uppercase tracking-wider text-on-surface-variant">{label}</p>
    <p className={`mt-0.5 text-sm font-bold text-on-surface break-words ${mono ? 'font-numeric' : ''}`}>
      {show(value)}
    </p>
  </div>
);

const Section = ({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) => (
  <Card>
    <CardHeader className="border-b border-outline-variant bg-surface-container-low">
      <CardTitle className="flex items-center gap-2 text-base">
        <span className="text-primary">{icon}</span>
        {title}
      </CardTitle>
      {description && <CardDescription>{description}</CardDescription>}
    </CardHeader>
    <CardContent className="p-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </CardContent>
  </Card>
);

const StudentProfile = ({ studentData }: StudentProfileProps) => {
  if (!studentData) return null;

  const addressLine = [
    studentData.street_address,
    studentData.place,
    studentData.city,
    studentData.state,
    studentData.pin_code,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="space-y-5">
      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-container/15 font-headline text-xl font-bold text-primary">
            {String(studentData.full_name || '?').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-headline text-xl font-bold text-on-surface sm:text-2xl truncate">
              {show(studentData.full_name)}
            </h1>
            <p className="mt-0.5 text-sm text-on-surface-variant">
              {show(studentData.class)} · {show(studentData.admission_number)}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge variant="secondary">{show(studentData.admission_type)}</Badge>
              <Badge variant="outline">{show(studentData.residency_type)}</Badge>
              <Badge variant="outline">{show(studentData.category)}</Badge>
            </div>
          </div>
        </div>
      </Card>

      <Section title="Personal details" icon={<User className="h-4 w-4" />}>
        <Field label="Date of birth" value={formatDate(studentData.date_of_birth)} mono />
        <Field label="Gender" value={studentData.gender} />
        <Field label="Aadhaar number" value={studentData.aadhaar_number} mono />
        <Field label="SATS number" value={studentData.sats_number} mono />
        <Field label="Last year %" value={studentData.last_year_percentage} mono />
        <Field label="Current school" value={studentData.current_school} />
      </Section>

      <Section title="Parent / guardian" icon={<Users className="h-4 w-4" />}>
        <Field label="Father's name" value={studentData.father_name} />
        <Field label="Father's occupation" value={studentData.father_occupation} />
        <Field label="Mother's name" value={studentData.mother_name} />
        <Field label="Mother's occupation" value={studentData.mother_occupation} />
        <Field label="Contact number" value={studentData.contact_number} mono />
        <Field label="Alternate contact" value={studentData.second_contact_number} mono />
        <Field label="Email" value={studentData.email} />
      </Section>

      <Section title="Address" icon={<MapPin className="h-4 w-4" />}>
        <div className="sm:col-span-2 lg:col-span-3">
          <p className="text-label uppercase tracking-wider text-on-surface-variant">Residential address</p>
          <p className="mt-0.5 text-sm font-bold text-on-surface break-words">{addressLine || '—'}</p>
        </div>
        <Field label="Landmark" value={studentData.landmark} />
        <Field label="Place" value={studentData.place} />
        <Field label="Pin code" value={studentData.pin_code} mono />
      </Section>

      <Section title="Academics" icon={<GraduationCap className="h-4 w-4" />}>
        <div className="sm:col-span-2 lg:col-span-3">
          <p className="text-label uppercase tracking-wider text-on-surface-variant">Exams preparing for</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {Array.isArray(studentData.exams_preparing_for) && studentData.exams_preparing_for.length > 0 ? (
              studentData.exams_preparing_for.map((exam: string) => (
                <Badge key={exam} variant="default" className="text-meta">
                  {exam}
                </Badge>
              ))
            ) : (
              <p className="text-sm font-bold text-on-surface">—</p>
            )}
          </div>
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <Field label="Subjects weak in" value={studentData.subjects_weak_in} />
        </div>
      </Section>

      <Section
        title="Admission record"
        description="Read-only. Contact the academy office to correct any details."
        icon={<FileText className="h-4 w-4" />}
      >
        <Field label="Admission number" value={studentData.admission_number} mono />
        <Field label="Admission date" value={formatDate(studentData.created_at)} mono />
        <Field label="Admission type" value={studentData.admission_type} />
        <Field label="Payment mode" value={studentData.payment_mode} />
        <Field label="Amount paid at admission" value={studentData.amount_paid} mono />
        <Field label="Transaction ID" value={studentData.transaction_id} mono />
        <Field label="Declaration date" value={formatDate(studentData.declaration_date)} mono />
      </Section>

      <Card className="p-4">
        <div className="flex items-center gap-2 text-on-surface-variant">
          <Home className="h-4 w-4 shrink-0" />
          <p className="text-meta">
            Need a correction in your profile? Reach the academy office with your admission number.
          </p>
        </div>
      </Card>
    </div>
  );
};

export default StudentProfile;
