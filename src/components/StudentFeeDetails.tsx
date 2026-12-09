import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { CreditCard, IndianRupee, Receipt, AlertCircle, CheckCircle2, Clock, Smartphone, ShieldCheck, ArrowRight } from 'lucide-react';
import { safeStorage } from '@/utils/safeStorage';
import UPIPaymentSheet from './UPIPaymentSheet';
import { getInstitutionSettings } from '@/utils/upiUtils';
import { useToast } from '@/hooks/use-toast';
import BrandLoader from './BrandLoader';

interface FeeDetails {
  id: string;
  total_fees: number;
  paid_amount: number;
  pending_amount: number;
  payment_status: string;
  fee_category: string;
  paid_date: string | null;
  fee_breakdown: any;
}

interface PaymentHistory {
  id: string;
  payment_amount: number;
  payment_date: string;
  payment_method: string;
  verification_status: 'pending_verification' | 'verified' | 'rejected';
  submitted_utr: string | null;
  transaction_id: string | null;
  receipt_number: string | null;
  notes: string | null;
}

const StudentFeeDetails = () => {
  const [isUPIOpen, setIsUPIOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const studentStr = safeStorage.getItem('visiona_student_data');
  const studentId: string | undefined = studentStr ? (() => { try { return JSON.parse(studentStr)?.id; } catch { return undefined; } })() : undefined;

  const {
    data: feePayload,
    isLoading: loading,
    error: queryError,
    refetch: refetchFeeDetails,
  } = useQuery({
    queryKey: ['student-fee-details', studentId],
    enabled: Boolean(studentId),
    queryFn: async () => {
      const [feeRes, settingsData] = await Promise.all([
        supabase
          .from('student_fees')
          .select('*, fee_payments(*)')
          .eq('application_id', studentId!)
          .maybeSingle(),
        getInstitutionSettings(),
      ]);

      if (feeRes.error) throw feeRes.error;

      const rawFee = feeRes.data as (FeeDetails & { fee_payments?: PaymentHistory[] }) | null;
      if (!rawFee) {
        return { feeDetails: null, paymentHistory: [] as PaymentHistory[], institution: settingsData };
      }

      const { fee_payments, ...feeOnly } = rawFee;
      const correctedPendingAmount = Math.max(0, feeOnly.total_fees - feeOnly.paid_amount);
      const correctedFeeData: FeeDetails = {
        ...feeOnly,
        pending_amount: correctedPendingAmount,
        paid_amount: Math.min(feeOnly.paid_amount, feeOnly.total_fees),
      };

      const sortedPayments = [...(fee_payments || [])].sort(
        (a, b) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime()
      );

      return {
        feeDetails: correctedFeeData,
        paymentHistory: sortedPayments,
        institution: settingsData,
      };
    },
  });

  const feeDetails = feePayload?.feeDetails ?? null;
  const paymentHistory = feePayload?.paymentHistory ?? [];
  const institution = feePayload?.institution ?? null;

  const { data: installments = [] } = useQuery({
    queryKey: ['student-fee-installments', studentId],
    enabled: Boolean(studentId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fee_installments')
        .select('*')
        .eq('application_id', studentId!)
        .order('due_date', { ascending: true });
      if (error) return [];
      return data || [];
    },
  });
  const error = queryError ? 'Failed to load fee details' : null;

  const fetchFeeDetails = () => {
    void queryClient.invalidateQueries({ queryKey: ['student-fee-details', studentId] });
    void refetchFeeDetails();
  };

  useEffect(() => {
    let mounted = true;

    const channelId = Date.now();
    const feeChannel = supabase
      .channel(`student-fees-changes-${channelId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'student_fees' },
        () => { if (mounted) fetchFeeDetails(); }
      )
      .subscribe();

    const paymentChannel = supabase
      .channel(`fee-payments-changes-${channelId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'fee_payments' },
        () => { if (mounted) fetchFeeDetails(); }
      )
      .subscribe();

    return () => {
      mounted = false;
      setTimeout(() => {
        supabase.removeChannel(feeChannel);
        supabase.removeChannel(paymentChannel);
      }, 100);
    };
  }, [studentId]);

  const getDisplayValues = (feeDetails: FeeDetails) => {
    const totalFees = feeDetails.total_fees;
    const paidAmount = Math.min(feeDetails.paid_amount, totalFees);
    const pendingAmount = Math.max(0, totalFees - paidAmount);

    return {
      totalFees,
      paidAmount,
      pendingAmount,
      completionPercentage: totalFees > 0 ? (paidAmount / totalFees) * 100 : 0
    };
  };

  if (loading) {
    return <BrandLoader size="sm" className="py-12" />;
  }

  if (error) {
    return (
      <Card className="border-dashed bg-surface-container-low">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <div className="p-4 rounded-full bg-destructive-container text-destructive-on-container mb-4">
            <AlertCircle className="h-7 w-7" />
          </div>
          <h3 className="font-headline text-xl font-bold text-on-surface">Error loading fees</h3>
          <p className="text-on-surface-variant text-sm text-center max-w-sm mt-2">
            {error}. Please try refreshing the page.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!feeDetails) {
    return (
      <Card className="border-dashed bg-surface-container-low">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <div className="p-4 rounded-full bg-primary-container/15 text-primary mb-4">
            <CreditCard className="h-7 w-7" />
          </div>
          <h3 className="font-headline text-xl font-bold text-on-surface">No fee details yet</h3>
          <p className="text-on-surface-variant text-sm text-center max-w-sm mt-2">
            Fee information will appear here once configured by the academy office.
          </p>
        </CardContent>
      </Card>
    );
  }

  const displayValues = getDisplayValues(feeDetails);
  const pendingVerificationCount = paymentHistory.filter(p => p.verification_status === 'pending_verification').length;

  const handleUPISuccess = async (transactionId: string) => {
    try {
      const utr = transactionId.trim();
      if (utr.length < 8) {
        toast({
          title: "Invalid UTR",
          description: "Please enter a valid UTR/transaction reference.",
          variant: "destructive",
        });
        return;
      }

      const { error } = await supabase.from('fee_payments').insert({
        student_fees_id: feeDetails!.id,
        payment_amount: displayValues.pendingAmount,
        payment_method: 'upi',
        transaction_id: utr,
        submitted_utr: utr,
        verification_status: 'pending_verification',
        payment_date: new Date().toISOString().split('T')[0],
        notes: `UPI payment submitted by student. Awaiting office verification. UTR: ${utr}`
      });

      if (error) throw error;

      toast({
        title: "Payment Sent To Office",
        description: "Your UTR was submitted successfully. Verification usually completes within 6 hours.",
      });

      setIsUPIOpen(false);
      fetchFeeDetails();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display-md text-on-surface">Financial Hub</h2>
          <p className="text-sm text-on-surface-variant">Clear fee breakdown, receipts, and UPI payment status</p>
        </div>
        {displayValues.pendingAmount > 0 && institution && (
          <Button
            onClick={() => setIsUPIOpen(true)}
            size="lg"
            variant="upi"
            className="w-full sm:w-auto gap-2 h-11 px-6"
          >
            <Smartphone className="h-4 w-4" />
            Pay fee via UPI
            <ArrowRight className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Total payable', value: displayValues.totalFees, badge: 'Payable', icon: IndianRupee, tone: 'bg-tertiary-container/15 text-tertiary' },
          { label: 'Amount cleared', value: displayValues.paidAmount, badge: 'Cleared', icon: CheckCircle2, tone: 'bg-success-container text-success-on-container' },
          { label: 'Balance due', value: displayValues.pendingAmount, badge: 'Due', icon: AlertCircle, tone: 'bg-destructive-container text-destructive-on-container' },
        ].map((card, i) => (
          <Card key={i} className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className={`${card.tone} p-2.5 rounded-[10px]`}>
                <card.icon className="h-5 w-5" />
              </div>
              <Badge variant="outline" className="text-[11px] uppercase tracking-wider">
                {card.badge}
              </Badge>
            </div>
            <p className="text-xs text-on-surface-variant font-bold uppercase tracking-wider">{card.label}</p>
            <h3 className="font-numeric text-2xl sm:text-3xl font-bold mt-1 text-on-surface">
              ₹{card.value.toLocaleString()}
            </h3>
          </Card>
        ))}
      </div>

      {pendingVerificationCount > 0 && (
        <Card className="border-warning/40 bg-warning-container/40">
          <CardContent className="p-4 flex items-start gap-3">
            <Clock className="h-5 w-5 text-warning mt-0.5 shrink-0" />
            <div>
              <p className="font-bold text-sm text-on-surface">
                {pendingVerificationCount} payment{pendingVerificationCount > 1 ? 's are' : ' is'} under office verification
              </p>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Verification is usually completed within 6 hours.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <Card className="overflow-hidden">
            <CardHeader className="bg-surface-container-low border-b border-outline-variant py-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Receipt className="h-5 w-5 text-primary" /> Fee Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 sm:p-6">
              <div className="space-y-3">
                {feeDetails.fee_breakdown && (feeDetails.fee_breakdown as any[]).map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3.5 bg-surface-container-low rounded-[10px] border border-outline-variant">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-[8px] bg-surface-container-lowest dark:bg-surface-container border border-outline-variant flex items-center justify-center font-numeric text-xs font-bold text-on-surface-variant">
                        {idx + 1}
                      </div>
                      <span className="font-bold text-sm text-on-surface">{item.name}</span>
                    </div>
                    <span className="font-numeric font-bold text-on-surface">₹{(item.amount || 0).toLocaleString()}</span>
                  </div>
                ))}

                <div className="pt-4 space-y-2">
                  <div className="flex justify-between text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                    <span>Clearing progress</span>
                    <span className="font-numeric text-primary">{displayValues.completionPercentage.toFixed(1)}%</span>
                  </div>
                  <div className="h-3 bg-surface-container-highest rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(displayValues.completionPercentage, 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="p-5 bg-success-container/25 border-success/30">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-success mt-0.5 shrink-0" />
              <div>
                <p className="font-bold text-sm text-on-surface">Verified UPI Payments</p>
                <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
                  Always confirm the merchant name "<strong>{institution?.merchant_name}</strong>" in your UPI app before authorizing payment.
                </p>
              </div>
            </div>
          </Card>
        </div>

        <Card className="overflow-hidden">
          <CardHeader className="bg-surface-container-low border-b border-outline-variant py-4">
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" /> Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-outline-variant">
              {paymentHistory.length > 0 ? (
                paymentHistory.map((payment) => (
                  <div key={payment.id} className="p-4 sm:p-5 hover:bg-surface-container-low transition-colors">
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-numeric text-xs font-medium text-on-surface-variant">
                        {new Date(payment.payment_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </span>
                      <Badge
                        variant={
                          payment.verification_status === 'verified'
                            ? 'success'
                            : payment.verification_status === 'rejected'
                              ? 'destructive'
                              : 'warning'
                        }
                        className="text-[10px] uppercase"
                      >
                        {payment.verification_status === 'verified'
                          ? 'Confirmed'
                          : payment.verification_status === 'rejected'
                            ? 'Rejected'
                            : 'Pending'}
                      </Badge>
                    </div>
                    <div className="flex items-end justify-between">
                      <h4 className="font-numeric text-xl font-bold text-on-surface">
                        ₹{payment.payment_amount.toLocaleString()}
                      </h4>
                      <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                        {payment.payment_method}
                      </span>
                    </div>
                    {(payment.submitted_utr || payment.transaction_id) && (
                      <p className="mt-1.5 font-numeric text-xs text-on-surface-variant">
                        UTR: {payment.submitted_utr || payment.transaction_id}
                      </p>
                    )}
                  </div>
                ))
              ) : (
                <div className="p-10 text-center text-on-surface-variant text-sm">
                  <Receipt className="h-7 w-7 mx-auto mb-2 opacity-50" />
                  No transactions yet
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {installments.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Installment Schedule</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {installments.map((inst) => {
              const today = new Date().toISOString().split('T')[0];
              const isOverdue = inst.status !== 'paid' && inst.due_date < today;
              return (
                <div
                  key={inst.id}
                  className="p-3.5 rounded-[12px] border border-outline-variant bg-surface-container-low space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-on-surface">{inst.title}</span>
                    <Badge
                      variant={
                        inst.status === 'paid'
                          ? 'success'
                          : isOverdue
                            ? 'destructive'
                            : 'warning'
                      }
                      className="text-[10px] uppercase"
                    >
                      {inst.status === 'paid' ? 'Paid' : isOverdue ? 'Overdue' : 'Upcoming'}
                    </Badge>
                  </div>
                  <p className="font-numeric text-lg font-bold text-on-surface">
                    ₹{Number(inst.amount_due).toLocaleString('en-IN')}
                  </p>
                  <p className="font-numeric text-xs text-on-surface-variant">
                    Due date: {inst.due_date}
                  </p>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {institution && (
        <UPIPaymentSheet
          isOpen={isUPIOpen}
          onClose={() => setIsUPIOpen(false)}
          amount={displayValues.pendingAmount}
          upiId={institution.upi_id}
          merchantName={institution.merchant_name}
          studentName="You"
          onPaymentSubmitted={handleUPISuccess}
        />
      )}
    </div>
  );
};

export default StudentFeeDetails;
