import StudentsSection from '@/components/StudentsSection';
import { Card } from '@/components/ui/card';
import { Users } from 'lucide-react';

const Students = () => {
  return (
    <div className="space-y-5 animate-in">
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-[12px] bg-primary-container/15 text-primary">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
              Student Management
            </h1>
            <p className="text-sm text-on-surface-variant">
              Manage student records, residency status, and contacts
            </p>
          </div>
        </div>
      </Card>

      <StudentsSection />
    </div>
  );
};

export default Students;
