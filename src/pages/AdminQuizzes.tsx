import AdminQuizManagement from '@/components/AdminQuizManagement';
import { Card } from '@/components/ui/card';
import { CheckCircle2 } from 'lucide-react';

const AdminQuizzes = () => {
  return (
    <div className="space-y-5 animate-in">
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-[12px] bg-secondary-container/20 text-secondary">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
              Quiz Management
            </h1>
            <p className="text-sm text-on-surface-variant">
              Assign Google Forms and practice quizzes to classes or students
            </p>
          </div>
        </div>
      </Card>

      <AdminQuizManagement />
    </div>
  );
};

export default AdminQuizzes;
