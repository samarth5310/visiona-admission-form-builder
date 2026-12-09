import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Inbox, CheckCircle2, X, Phone } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

const AdminInquiriesPanel = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [processingId, setProcessingId] = useState<string | null>(null);

  const { data: inquiries = [], refetch } = useQuery({
    queryKey: ['admin-pending-inquiries'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('admission_inquiries')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: false });
      if (error) return [];
      return data || [];
    },
  });

  const handleApproveAndAdmit = async (inq: any) => {
    setProcessingId(inq.id);
    try {
      const admNo = `VA-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
      const today = new Date().toISOString().split('T')[0];

      const { error: insertErr } = await supabase.from('applications').insert({
        admission_number: admNo,
        admission_type: inq.residency_type === 'residential' ? 'residential' : 'local',
        residency_type: inq.residency_type || 'non_residential',
        full_name: inq.student_name,
        date_of_birth: today,
        gender: 'Not Specified',
        class: inq.current_class,
        current_school: '—',
        aadhaar_number: '000000000000',
        father_name: inq.parent_name,
        mother_name: '—',
        father_occupation: '—',
        mother_occupation: '—',
        contact_number: inq.contact_number,
        email: 'pending@visiona.edu',
        sats_number: '—',
        street_address: inq.city || '—',
        city: inq.city || 'Bagalkot',
        state: 'Karnataka',
        pin_code: '587102',
        last_year_percentage: 0,
        category: 'general',
        exams_preparing_for: inq.target_exam ? [inq.target_exam.toLowerCase()] : [],
        payment_mode: 'pending',
        transaction_id: '',
        amount_paid: 0,
        place: inq.city || 'Bagalkot',
        declaration_date: today,
      });

      if (insertErr) throw insertErr;

      await supabase
        .from('admission_inquiries')
        .update({ status: 'approved' })
        .eq('id', inq.id);

      toast({
        title: 'Admitted!',
        description: `${inq.student_name} admitted (${admNo}). Update DOB & full profile in Students.`,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-pending-inquiries'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-student-count'] }),
        queryClient.invalidateQueries({ queryKey: ['students-directory'] }),
      ]);
      await refetch();
    } catch (err) {
      toast({
        title: 'Approval Failed',
        description: err instanceof Error ? err.message : 'Could not admit inquiry.',
        variant: 'destructive',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleDismiss = async (id: string) => {
    setProcessingId(id);
    try {
      await supabase.from('admission_inquiries').update({ status: 'rejected' }).eq('id', id);
      await refetch();
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <Card>
      <CardHeader className="border-b border-outline-variant bg-surface-container-low p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Inbox className="h-5 w-5 text-primary" />
            Pending Admission Inquiries
          </CardTitle>
          <Badge variant="outline" className="font-numeric">
            {inquiries.length} pending
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-4 sm:p-5">
        {inquiries.length === 0 ? (
          <p className="text-sm text-on-surface-variant text-center py-4">
            No pending online inquiries right now.
          </p>
        ) : (
          <div className="space-y-2.5">
            {inquiries.map((inq: any) => (
              <div
                key={inq.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-outline-variant bg-surface-container-low"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-bold text-sm text-on-surface">{inq.student_name}</h4>
                    <Badge variant="outline" className="text-[10px]">
                      Class {inq.current_class}
                    </Badge>
                    {inq.target_exam && (
                      <Badge variant="success" className="text-[10px]">
                        {inq.target_exam}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-on-surface-variant mt-0.5 font-numeric">
                    Parent: {inq.parent_name} · <Phone className="inline h-3 w-3" /> {inq.contact_number}
                    {inq.city ? ` · ${inq.city}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  <Button
                    size="sm"
                    disabled={processingId === inq.id}
                    onClick={() => void handleApproveAndAdmit(inq)}
                    className="h-10 text-xs gap-1.5"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve & Admit
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    disabled={processingId === inq.id}
                    onClick={() => void handleDismiss(inq.id)}
                    aria-label="Dismiss inquiry"
                    className="h-10 w-10 text-destructive"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default AdminInquiriesPanel;
