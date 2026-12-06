import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, Receipt, History, Trash2, Plus } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import PaymentForm from './PaymentForm';
import PaymentHistory from './PaymentHistory';
import ReceiptGenerator from './ReceiptGenerator';

interface Student {
  id: string;
  full_name: string;
  class: string;
  contact_number: string;
  created_at: string;
  total_fees: number;
  paid_amount: number;
  pending_amount: number;
  payment_status: string;
  paid_date: string | null;
  fee_id?: string;
  admission_number?: string;
}

interface FeeDetailsModalProps {
  student: Student | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: () => void;
}

interface FeeItem {
  name: string;
  amount: number;
}

const FeeDetailsModal = ({ student, isOpen, onClose, onUpdate }: FeeDetailsModalProps) => {
  const [feeBreakdown, setFeeBreakdown] = useState<FeeItem[]>([]);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [showPaymentHistory, setShowPaymentHistory] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (student && isOpen) {
      loadFeeDetails();
    }
  }, [student, isOpen]);

  const loadFeeDetails = async () => {
    if (!student) return;

    try {
      const { data, error } = await supabase
        .from('student_fees')
        .select('*')
        .eq('application_id', student.id)
        .maybeSingle();

      if (error) throw error;

      if (data?.fee_breakdown) {
        setFeeBreakdown(data.fee_breakdown as unknown as FeeItem[]);
      } else if (data?.total_fees) {
        setFeeBreakdown([{ name: 'Total Fees', amount: data.total_fees }]);
      } else {
        setFeeBreakdown([{ name: 'Admission Fee', amount: 0 }]);
      }
    } catch (error) {
      console.error('Error loading fee details:', error);
    }
  };

  const addFeeItem = () => {
    setFeeBreakdown([...feeBreakdown, { name: '', amount: 0 }]);
  };

  const removeFeeItem = (index: number) => {
    setFeeBreakdown(feeBreakdown.filter((_, i) => i !== index));
  };

  const updateFeeItem = (index: number, field: keyof FeeItem, value: string | number) => {
    const newBreakdown = [...feeBreakdown];
    newBreakdown[index] = { ...newBreakdown[index], [field]: value };
    setFeeBreakdown(newBreakdown);
  };

  const calculateGrandTotal = () => {
    return feeBreakdown.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  };

  const handleSaveFeeStructure = async () => {
    if (!student) return;

    try {
      setLoading(true);
      const grandTotal = calculateGrandTotal();
      const currentPaid = Number(student.paid_amount || 0);
      const normalizedPaid = Math.min(Math.max(0, currentPaid), grandTotal);
      const normalizedPending = Math.max(0, grandTotal - normalizedPaid);
      const normalizedStatus = grandTotal <= 0
        ? 'not_set'
        : normalizedPaid >= grandTotal
          ? 'paid'
          : normalizedPaid > 0
            ? 'partial'
            : 'pending';

      const { error } = await supabase
        .from('student_fees')
        .upsert({
          application_id: student.id,
          total_fees: grandTotal,
          fee_breakdown: feeBreakdown as any,
          paid_amount: normalizedPaid,
          pending_amount: normalizedPending,
          payment_status: normalizedStatus
        }, { onConflict: 'application_id' });

      if (error) throw error;

      toast({ title: "Success", description: "Fee structure updated." });
      onUpdate();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleMarkFullyPaid = async () => {
    if (!student || student.total_fees <= 0) return;

    try {
      setLoading(true);
      const remainingAmount = Math.max(0, student.total_fees - student.paid_amount);
      const { data: authData } = await supabase.auth.getSession();
      const verifierId = authData?.session?.user?.id || null;

      if (remainingAmount <= 0) {
        toast({
          title: "Already Paid",
          description: "This student has already paid the full amount.",
        });
        return;
      }

      // Add payment record
      const { error: paymentError } = await supabase
        .from('fee_payments')
        .insert({
          student_fees_id: student.fee_id,
          payment_amount: remainingAmount,
          payment_method: 'adjustment',
          verification_status: 'verified',
          verified_at: new Date().toISOString(),
          verified_by: verifierId,
          notes: 'Marked as fully paid by admin'
        });

      if (paymentError) throw paymentError;

      // Update student_fees to reflect fully paid status
      const { error: updateError } = await supabase
        .from('student_fees')
        .update({
          paid_amount: student.total_fees,
          pending_amount: 0,
          payment_status: 'paid',
          paid_date: new Date().toISOString().split('T')[0]
        })
        .eq('id', student.fee_id);

      if (updateError) throw updateError;

      toast({
        title: "Success",
        description: "Student marked as fully paid.",
      });

      onUpdate();
    } catch (error) {
      console.error('Error marking as fully paid:', error);
      toast({
        title: "Error",
        description: "Failed to mark as fully paid.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      not_set: { label: 'Not Set', variant: 'outline' as const },
      pending: { label: 'Pending', variant: 'destructive' as const },
      partial: { label: 'Partial', variant: 'warning' as const },
      paid: { label: 'Paid', variant: 'success' as const }
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.not_set;

    return (
      <Badge variant={config.variant}>
        {config.label}
      </Badge>
    );
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  if (!student) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-6xl max-h-[88svh] sm:max-h-[90vh] flex flex-col p-0 sm:p-6 rounded-[16px] border border-outline-variant overflow-hidden [&>button]:top-4">
        <DialogHeader className="px-6 pt-6 sm:p-0">
          <DialogTitle className="font-headline text-2xl">Fee Management — {student.full_name}</DialogTitle>
          <DialogDescription className="sr-only">
            Manage fees and view payment history for {student.full_name}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 overflow-y-auto p-4 sm:p-0 flex-1 scrollbar-hide">
          {/* Student Information Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Student Information</span>
                {getStatusBadge(student.payment_status)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-on-surface-variant text-xs font-bold uppercase tracking-wider">Name</span>
                  <p className="font-bold text-on-surface mt-0.5">{student.full_name}</p>
                </div>
                <div>
                  <span className="text-on-surface-variant text-xs font-bold uppercase tracking-wider">Class</span>
                  <p className="font-bold text-on-surface mt-0.5">{student.class}</p>
                </div>
                <div>
                  <span className="text-on-surface-variant text-xs font-bold uppercase tracking-wider">Phone</span>
                  <p className="font-numeric font-bold text-on-surface mt-0.5">{student.contact_number}</p>
                </div>
                <div>
                  <span className="text-on-surface-variant text-xs font-bold uppercase tracking-wider">Applied</span>
                  <p className="font-numeric font-bold text-on-surface mt-0.5">
                    {new Date(student.created_at).toLocaleDateString('en-IN')}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Current Fee Status */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-primary" />
                Current Fee Status
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 text-center">
                <div className="p-4 rounded-[10px] border border-tertiary/25 bg-tertiary-container/15">
                  <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Total Fees</p>
                  <p className="font-numeric text-2xl font-bold text-tertiary mt-1">
                    {formatCurrency(student.total_fees)}
                  </p>
                </div>
                <div className="p-4 rounded-[10px] border border-success/25 bg-success-container/30">
                  <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Paid Amount</p>
                  <p className="font-numeric text-2xl font-bold text-success mt-1">
                    {formatCurrency(student.paid_amount)}
                  </p>
                </div>
                <div className="p-4 rounded-[10px] border border-destructive/25 bg-destructive-container/30">
                  <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Pending Balance</p>
                  <p className="font-numeric text-2xl font-bold text-destructive mt-1">
                    {formatCurrency(Math.max(0, student.total_fees - student.paid_amount))}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Fee Setup Form - Granular Breakdown */}
          <Card className="overflow-hidden">
            <CardHeader className="bg-surface-container-low border-b border-outline-variant">
              <CardTitle className="flex items-center justify-between text-lg">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-primary-container/15 text-primary rounded-[8px]">
                    <Plus className="h-4 w-4" />
                  </div>
                  Fee Breakdown
                </div>
                <Button variant="outline" size="sm" onClick={addFeeItem} className="gap-2">
                  <Plus className="h-4 w-4" /> Add Item
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 sm:p-6 space-y-4">
              {feeBreakdown.map((item, index) => (
                <div key={index} className="flex flex-col sm:flex-row gap-3 items-end sm:items-center bg-surface-container-low p-4 rounded-[10px] border border-outline-variant">
                  <div className="flex-1 w-full space-y-1">
                    <Label className="text-[11px] uppercase font-bold text-on-surface-variant">Description</Label>
                    <Input
                      placeholder="e.g. Tuition Fee"
                      value={item.name}
                      onChange={e => updateFeeItem(index, 'name', e.target.value)}
                    />
                  </div>
                  <div className="w-full sm:w-40 space-y-1">
                    <Label className="text-[11px] uppercase font-bold text-on-surface-variant">Amount</Label>
                    <div className="relative">
                      <span className="font-numeric absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant">₹</span>
                      <Input
                        type="number"
                        className="pl-7 font-numeric"
                        value={item.amount}
                        onChange={e => updateFeeItem(index, 'amount', Number(e.target.value))}
                      />
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => removeFeeItem(index)}
                    aria-label="Remove fee item"
                    className="text-destructive hover:bg-destructive-container hover:text-destructive-on-container shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}

              <div className="mt-4 p-5 sm:p-6 bg-primary-container text-primary-on-container rounded-[12px] border border-primary/30 flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="text-center sm:text-left">
                  <p className="text-primary-on-container/80 text-xs font-bold uppercase tracking-wider mb-1">Aggregate Total</p>
                  <h2 className="font-numeric text-3xl sm:text-4xl font-bold text-white">{formatCurrency(calculateGrandTotal())}</h2>
                </div>
                <Button
                  onClick={handleSaveFeeStructure}
                  disabled={loading}
                  variant="secondary"
                  size="lg"
                  className="w-full sm:w-auto px-8 h-11"
                >
                  {loading ? 'Saving…' : 'Sync fee structure'}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-4 gap-3">
                <Button
                  variant="outline"
                  onClick={() => setShowPaymentForm(true)}
                  className="flex items-center gap-2"
                  disabled={student.total_fees <= 0}
                >
                  <DollarSign className="h-4 w-4" />
                  Add Payment
                </Button>

                <Button
                  variant="outline"
                  onClick={handleMarkFullyPaid}
                  disabled={loading || student.pending_amount <= 0}
                  className="flex items-center gap-2"
                >
                  <Receipt className="h-4 w-4" />
                  Mark Fully Paid
                </Button>

                <Button
                  variant="outline"
                  onClick={() => setShowPaymentHistory(!showPaymentHistory)}
                  className="flex items-center gap-2"
                >
                  <History className="h-4 w-4" />
                  Payment History
                </Button>

                <ReceiptGenerator
                  student={student}
                  disabled={loading}
                />
              </div>
            </CardContent>
          </Card>

          {/* Payment History Section */}
          {
            showPaymentHistory && student.fee_id && (
              <PaymentHistory
                studentFeesId={student.fee_id}
                studentData={student}
                onUpdate={onUpdate}
              />
            )
          }
        </div>

        {/* Payment Form Modal */}
        {
          showPaymentForm && student.fee_id && (
            <PaymentForm
              studentFeesId={student.fee_id}
              studentName={student.full_name}
              pendingAmount={Math.max(0, student.total_fees - student.paid_amount)}
              isOpen={showPaymentForm}
              onClose={() => setShowPaymentForm(false)}
              onSuccess={() => {
                setShowPaymentForm(false);
                onUpdate();
              }}
            />
          )
        }
      </DialogContent>
    </Dialog>
  );
};

export default FeeDetailsModal;
