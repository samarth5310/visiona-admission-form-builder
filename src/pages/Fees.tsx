import FeesManagement from '@/components/FeesManagement';
import { Card } from '@/components/ui/card';
import { CreditCard } from 'lucide-react';

const Fees = () => {
  return (
    <div className="space-y-5 animate-in">
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-[12px] bg-primary-container/15 text-primary">
            <CreditCard className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">
              Fees Management
            </h1>
            <p className="text-sm text-on-surface-variant">
              Track fee structures, UPI verifications, and payment receipts
            </p>
          </div>
        </div>
      </Card>

      <FeesManagement />
    </div>
  );
};

export default Fees;
