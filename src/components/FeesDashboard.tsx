import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, Users, CreditCard, IndianRupee, Settings, Sparkles } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardWhatsAppIntegration from './DashboardWhatsAppIntegration';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";

interface DashboardMetrics {
  totalStudents: number;
  totalFeesCollected: number;
  pendingAmount: number;
  collectionRate: number;
}

interface RecentPayment {
  id: string;
  student_name: string;
  payment_amount: number;
  payment_date: string;
  payment_method: string;
}

const FeesDashboard = () => {
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    totalStudents: 0,
    totalFeesCollected: 0,
    pendingAmount: 0,
    collectionRate: 0
  });
  const [recentPayments, setRecentPayments] = useState<RecentPayment[]>([]);
  const [pendingVerifications, setPendingVerifications] = useState(0);
  const [settings, setSettings] = useState({ upi_id: '', merchant_name: '', address: '', phone: '' });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: dashboardData, isLoading: loading } = useQuery({
    queryKey: ['fees-dashboard'],
    queryFn: async () => {
      const [studentsRes, paymentsRes, pendingRes, settingsRes] = await Promise.all([
        supabase
          .from('applications')
          .select('id, student_fees (total_fees, paid_amount, pending_amount)'),
        supabase
          .from('fee_payments')
          .select('id, payment_amount, payment_date, payment_method, student_fees (applications (full_name))')
          .eq('verification_status', 'verified')
          .order('created_at', { ascending: false })
          .limit(5),
        supabase
          .from('fee_payments')
          .select('id', { count: 'exact', head: true })
          .eq('verification_status', 'pending_verification'),
        supabase.from('institution_settings').select('*').maybeSingle(),
      ]);

      if (studentsRes.error) throw studentsRes.error;
      if (paymentsRes.error) throw paymentsRes.error;

      const studentsData = studentsRes.data || [];
      let totalFeesCollected = 0;
      let pendingAmount = 0;
      let totalFees = 0;

      studentsData.forEach((student) => {
        const fees = Array.isArray(student.student_fees) ? student.student_fees[0] : student.student_fees;
        if (fees) {
          const studentTotalFees = Number(fees.total_fees || 0);
          const studentPaidAmount = Math.min(studentTotalFees, Math.max(0, Number(fees.paid_amount || 0)));
          const studentPendingAmount = Math.max(0, studentTotalFees - studentPaidAmount);

          totalFeesCollected += studentPaidAmount;
          pendingAmount += studentPendingAmount;
          totalFees += studentTotalFees;
        }
      });

      const computedMetrics: DashboardMetrics = {
        totalStudents: studentsData.length,
        totalFeesCollected,
        pendingAmount,
        collectionRate: totalFees > 0 ? Math.round((totalFeesCollected / totalFees) * 100) : 0,
      };

      const mappedPayments: RecentPayment[] = (paymentsRes.data || []).map((p) => ({
        id: p.id,
        student_name: p.student_fees?.applications?.full_name || 'Unknown',
        payment_amount: p.payment_amount,
        payment_date: p.payment_date,
        payment_method: p.payment_method,
      }));

      return {
        metrics: computedMetrics,
        recentPayments: mappedPayments,
        pendingVerifications: pendingRes.count || 0,
        settings: settingsRes.data
          ? {
              upi_id: settingsRes.data.upi_id,
              merchant_name: settingsRes.data.merchant_name,
              address: settingsRes.data.address || '',
              phone: settingsRes.data.phone || '',
            }
          : null,
      };
    },
  });

  useEffect(() => {
    if (dashboardData) {
      setMetrics(dashboardData.metrics);
      setRecentPayments(dashboardData.recentPayments);
      setPendingVerifications(dashboardData.pendingVerifications);
      if (dashboardData.settings) {
        setSettings(dashboardData.settings);
      }
    }
  }, [dashboardData]);

  const saveSettings = async () => {
    try {
      const existing = await supabase.from('institution_settings').select('id').maybeSingle();
      const { error } = await supabase.from('institution_settings').upsert({
        id: existing.data?.id || undefined,
        upi_id: settings.upi_id,
        merchant_name: settings.merchant_name,
        address: settings.address,
        phone: settings.phone
      });
      if (error) throw error;
      toast({ title: "Settings Saved", description: "Institution payment settings updated." });
      setIsSettingsOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['fees-dashboard'] });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  if (loading) return <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6"><div className="h-28 bg-surface-container-high animate-pulse rounded-[12px] col-span-full"></div></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="font-headline text-2xl font-bold text-on-surface flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Fees Ecosystem
          </h2>
          <p className="text-on-surface-variant text-sm">Real-time collection summary and verification queue</p>
          {pendingVerifications > 0 && (
            <p className="text-warning text-xs font-bold mt-1">
              {pendingVerifications} payment{pendingVerifications > 1 ? 's' : ''} awaiting office verification
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-end w-full sm:w-auto">
          <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2">
                <Settings className="h-4 w-4 text-primary" /> Institution settings
              </Button>
            </DialogTrigger>
            <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-lg max-h-[88svh] overflow-y-auto rounded-[16px] p-5 sm:p-6 bg-surface-container-lowest dark:bg-surface-container-high border border-outline-variant">
              <DialogHeader>
                <DialogTitle className="font-headline text-2xl">Institution payment settings</DialogTitle>
                <DialogDescription className="text-on-surface-variant">
                  Configure your academy UPI ID and merchant name for student payments.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>UPI ID</Label>
                  <Input value={settings.upi_id} onChange={e => setSettings({ ...settings, upi_id: e.target.value })} placeholder="example@upi" />
                </div>
                <div className="space-y-2">
                  <Label>Merchant name</Label>
                  <Input value={settings.merchant_name} onChange={e => setSettings({ ...settings, merchant_name: e.target.value })} placeholder="Visiona Academy" />
                </div>
                <div className="space-y-2">
                  <Label>Institution address</Label>
                  <Input value={settings.address} onChange={e => setSettings({ ...settings, address: e.target.value })} placeholder="123 Education St, City" />
                </div>
                <div className="space-y-2">
                  <Label>Contact phone</Label>
                  <Input value={settings.phone} onChange={e => setSettings({ ...settings, phone: e.target.value })} placeholder="+91 1234567890" />
                </div>
                <Button className="w-full" onClick={saveSettings}>Save settings</Button>
              </div>
            </DialogContent>
          </Dialog>
          <DashboardWhatsAppIntegration />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Total revenue', value: metrics.totalFeesCollected, icon: IndianRupee, tone: 'bg-success-container text-success-on-container' },
          { label: 'Outstanding', value: metrics.pendingAmount, icon: CreditCard, tone: 'bg-destructive-container text-destructive-on-container' },
          { label: 'Active learners', value: metrics.totalStudents, icon: Users, tone: 'bg-tertiary-container/15 text-tertiary', suffix: '' },
          { label: 'Collection rate', value: metrics.collectionRate, icon: TrendingUp, tone: 'bg-warning-container text-warning-on-container', suffix: '%' },
        ].map((stat, i) => (
          <Card key={i} className="p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <div className={`${stat.tone} p-2.5 rounded-[10px] shrink-0`}>
                <stat.icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider leading-tight">{stat.label}</p>
                <h3 className="font-numeric text-xl sm:text-2xl font-bold text-on-surface truncate mt-0.5">
                  {typeof stat.value === 'number' && (stat.label.includes('revenue') || stat.label === 'Outstanding') ? formatCurrency(stat.value) : stat.value}
                  {stat.suffix ?? ''}
                </h3>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-xl flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            Recent Transactions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentPayments.map(payment => (
              <div key={payment.id} className="flex items-center justify-between p-3.5 rounded-[10px] border border-outline-variant bg-surface-container-low">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-primary-container/15 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                    {payment.student_name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-on-surface truncate">{payment.student_name}</p>
                    <p className="font-numeric text-xs text-on-surface-variant">{new Date(payment.payment_date).toLocaleDateString('en-IN')}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-numeric font-bold text-sm text-success">{formatCurrency(payment.payment_amount)}</p>
                  <Badge variant="outline" className="text-[10px] uppercase font-bold mt-0.5">
                    {payment.payment_method}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default FeesDashboard;
