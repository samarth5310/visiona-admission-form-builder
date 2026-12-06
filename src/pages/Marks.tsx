import MarksManagement from '@/components/MarksManagement';
import { Card } from '@/components/ui/card';
import { GraduationCap } from 'lucide-react';

const Marks = () => {
  return (
    <div className="space-y-5 animate-in">
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-[12px] bg-tertiary-container/15 text-tertiary">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
              Marks Management
            </h1>
            <p className="text-sm text-on-surface-variant">
              Record and review individual or batch test results
            </p>
          </div>
        </div>
      </Card>

      <MarksManagement />
    </div>
  );
};

export default Marks;
