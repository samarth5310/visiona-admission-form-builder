import AdminHomework from '@/components/AdminHomework';
import { Card } from '@/components/ui/card';
import { BookOpen } from 'lucide-react';

const Homework = () => {
  return (
    <div className="space-y-5 animate-in">
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-[12px] bg-primary-container/15 text-primary">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
              Homework Management
            </h1>
            <p className="text-sm text-on-surface-variant">
              Assign and manage class or individual study tasks
            </p>
          </div>
        </div>
      </Card>

      <AdminHomework />
    </div>
  );
};

export default Homework;
