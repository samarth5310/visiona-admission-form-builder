import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BellRing, Calendar, CheckCircle2, Plus, Send, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { triggerPushNotification } from '@/utils/pushNotifications';

export interface InstallmentStudentSummary {
  id: string;
  full_name: string;
  class: string;
  total_fees: number;
  paid_amount: number;
  pending_amount: number;
}

interface InstallmentPlansModalProps {
  students: InstallmentStudentSummary[];
  isOpen: boolean;
  onClose: () => void;
}

interface DraftInstallment {
  title: string;
  amount_due: string;
  due_date: string;
}

const addDaysIso = (baseDate: string, days: number) => {
  const dt = new Date(baseDate);
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().split('T')[0];
};

const InstallmentPlansModal = ({ students, isOpen, onClose }: InstallmentPlansModalProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'tracker' | 'create'>('tracker');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'overdue' | 'paid'>('all');
  const [runningAuto, setRunningAuto] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create Plan Form State
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [splitCount, setSplitCount] = useState('3');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [intervalDays, setIntervalDays] = useState('30');
  const [drafts, setDrafts] = useState<DraftInstallment[]>([]);
  const [savingPlan, setSavingPlan] = useState(false);

  const studentMap = useMemo(() => {
    const map = new Map<string, InstallmentStudentSummary>();
    students.forEach((s) => map.set(s.id, s));
    return map;
  }, [students]);

  const { data: installments = [], isLoading } = useQuery({
    queryKey: ['admin-fee-installments'],
    enabled: isOpen,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('fee_installments')
        .select('*')
        .order('due_date', { ascending: true });
      if (error) return [];
      return data || [];
    },
  });

  const today = new Date().toISOString().split('T')[0];

  const filteredInstallments = useMemo(() => {
    return installments.filter((inst) => {
      const effectiveStatus =
        inst.status !== 'paid' && inst.due_date < today ? 'overdue' : inst.status;
      if (statusFilter === 'all') return true;
      return effectiveStatus === statusFilter;
    });
  }, [installments, statusFilter, today]);

  const invalidateInstallments = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-fee-installments'] });
    queryClient.invalidateQueries({ queryKey: ['student-fee-installments'] });
  };

  const handleGenerateSplit = () => {
    const student = studentMap.get(selectedStudentId);
    if (!student) {
      toast({ title: 'Select a student first', variant: 'destructive' });
      return;
    }
    const baseAmount = student.pending_amount > 0 ? student.pending_amount : student.total_fees || 3000;
    const count = Math.max(1, Math.min(12, parseInt(splitCount, 10) || 3));
    const stepDays = Math.max(1, parseInt(intervalDays, 10) || 30);
    const perPart = Math.floor(baseAmount / count);
    const remainder = baseAmount - perPart * count;

    const generated: DraftInstallment[] = Array.from({ length: count }, (_, idx) => ({
      title: `Installment ${idx + 1}`,
      amount_due: String(idx === 0 ? perPart + remainder : perPart),
      due_date: addDaysIso(startDate, idx * stepDays),
    }));
    setDrafts(generated);
  };

  const handleSavePlan = async () => {
    if (!selectedStudentId) {
      toast({ title: 'Select a student', variant: 'destructive' });
      return;
    }
    const validRows = drafts.filter(
      (d) => d.title.trim() && Number(d.amount_due) > 0 && d.due_date
    );
    if (validRows.length === 0) {
      toast({ title: 'Add at least one valid installment', variant: 'destructive' });
      return;
    }

    setSavingPlan(true);
    try {
      const existingCount = installments.filter((i) => i.application_id === selectedStudentId).length;
      const rows = validRows.map((d, idx) => ({
        application_id: selectedStudentId,
        installment_number: existingCount + idx + 1,
        title: d.title.trim(),
        amount_due: Number(d.amount_due),
        paid_amount: 0,
        due_date: d.due_date,
        status: d.due_date < today ? 'overdue' : 'pending',
      }));

      const { error } = await supabase.from('fee_installments').insert(rows);
      if (error) throw error;

      const student = studentMap.get(selectedStudentId);
      void triggerPushNotification({
        title: 'Fee Installment Schedule Added',
        body: `${rows.length} fee installment(s) scheduled for ${student?.full_name || 'you'}. First due: ${rows[0].due_date}.`,
        targetRole: 'student',
        studentId: selectedStudentId,
        data: { type: 'fee_installment' },
      });

      toast({
        title: 'Installment Plan Created',
        description: `${rows.length} installment(s) saved for ${student?.full_name || 'student'}.`,
      });
      setDrafts([]);
      setSelectedStudentId('');
      invalidateInstallments();
      setActiveTab('tracker');
    } catch (err) {
      toast({
        title: 'Failed to save plan',
        description: err instanceof Error ? err.message : 'Ensure migration is applied.',
        variant: 'destructive',
      });
    } finally {
      setSavingPlan(false);
    }
  };

  const handleMarkPaid = async (inst: any) => {
    setBusyId(inst.id);
    try {
      const { error } = await supabase
        .from('fee_installments')
        .update({
          paid_amount: inst.amount_due,
          status: 'paid',
          updated_at: new Date().toISOString(),
        })
        .eq('id', inst.id);
      if (error) throw error;
      toast({ title: 'Installment marked as paid' });
      invalidateInstallments();
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Could not update status.',
        variant: 'destructive',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSendSinglePush = async (inst: any) => {
    setBusyId(inst.id);
    try {
      const remaining = Math.max(0, Number(inst.amount_due) - Number(inst.paid_amount || 0));
      const body = `${inst.title}: ₹${remaining.toLocaleString('en-IN')} is ${
        inst.due_date < today ? 'overdue since' : 'due on'
      } ${inst.due_date}.`;

      await supabase.from('notifications').insert({
        message: body,
        filter_type: 'student',
        filter_value: inst.application_id,
        sender_id: 'admin',
      });

      await triggerPushNotification({
        title: 'Fee Installment Reminder',
        body,
        targetRole: 'student',
        studentId: inst.application_id,
        data: { type: 'fee_installment', installment_id: inst.id },
      });

      await supabase
        .from('fee_installments')
        .update({ last_reminded_at: new Date().toISOString() })
        .eq('id', inst.id);

      toast({ title: 'Reminder sent to student app' });
      invalidateInstallments();
    } catch (err) {
      toast({
        title: 'Reminder failed',
        description: err instanceof Error ? err.message : 'Could not send reminder.',
        variant: 'destructive',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteInstallment = async (id: string) => {
    setBusyId(id);
    try {
      const { error } = await supabase.from('fee_installments').delete().eq('id', id);
      if (error) throw error;
      invalidateInstallments();
    } finally {
      setBusyId(null);
    }
  };

  const handleRunAutoReminders = async () => {
    setRunningAuto(true);
    try {
      const { data, error } = await supabase.functions.invoke('send-push', {
        body: { action: 'process_due_installments' },
      });
      if (error) throw error;
      toast({
        title: 'Auto-Reminders Processed',
        description: `Overdue updated: ${data?.updatedOverdue ?? 0} • Students reminded: ${
          data?.remindedCount ?? 0
        } • Push sent: ${data?.pushSent ?? 0}`,
      });
      invalidateInstallments();
    } catch (err) {
      toast({
        title: 'Auto-reminder failed',
        description: err instanceof Error ? err.message : 'Deploy send-push Edge Function first.',
        variant: 'destructive',
      });
    } finally {
      setRunningAuto(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-3xl max-h-[88svh] overflow-hidden rounded-[16px] p-4 sm:p-6 flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-on-surface">
            <Calendar className="h-5 w-5 text-primary" />
            Installment Plans & Auto-Reminders
          </DialogTitle>
          <DialogDescription>
            Schedule student fee due dates and send automated Firebase push + in-app reminders.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as 'tracker' | 'create')}
          className="flex-1 flex flex-col overflow-hidden"
        >
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="tracker">Due Tracker ({installments.length})</TabsTrigger>
            <TabsTrigger value="create">+ Create Plan</TabsTrigger>
          </TabsList>

          <TabsContent value="tracker" className="flex-1 flex flex-col overflow-hidden space-y-3 mt-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'overdue', 'pending', 'paid'] as const).map((st) => (
                  <Button
                    key={st}
                    type="button"
                    size="sm"
                    variant={statusFilter === st ? 'default' : 'outline'}
                    onClick={() => setStatusFilter(st)}
                    className="h-8 text-xs capitalize"
                  >
                    {st}
                  </Button>
                ))}
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={runningAuto}
                onClick={() => void handleRunAutoReminders()}
                className="h-8 text-xs gap-1.5"
              >
                <BellRing className="h-3.5 w-3.5 text-primary" />
                {runningAuto ? 'Processing…' : 'Run Due Auto-Reminders'}
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {isLoading ? (
                <p className="text-sm text-center py-6 text-on-surface-variant">Loading installments…</p>
              ) : filteredInstallments.length === 0 ? (
                <div className="p-8 text-center rounded-[12px] border border-dashed border-outline-variant text-sm text-on-surface-variant">
                  No installments found. Switch to <strong>+ Create Plan</strong> to schedule due dates.
                </div>
              ) : (
                filteredInstallments.map((inst) => {
                  const stu = studentMap.get(inst.application_id);
                  const isOverdue = inst.status !== 'paid' && inst.due_date < today;
                  return (
                    <div
                      key={inst.id}
                      className="p-3 rounded-[10px] border border-outline-variant bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-sm text-on-surface truncate">
                            {stu?.full_name || 'Student'}
                          </span>
                          {stu?.class && (
                            <Badge variant="outline" className="text-[10px]">
                              Class {stu.class}
                            </Badge>
                          )}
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
                            {inst.status === 'paid' ? 'Paid' : isOverdue ? 'Overdue' : 'Pending'}
                          </Badge>
                        </div>
                        <p className="text-xs text-on-surface-variant font-numeric">
                          {inst.title} • ₹{Number(inst.amount_due).toLocaleString('en-IN')} • Due: {inst.due_date}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {inst.status !== 'paid' && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busyId === inst.id}
                              onClick={() => void handleSendSinglePush(inst)}
                              className="h-8 text-xs gap-1"
                            >
                              <Send className="h-3 w-3" />
                              Remind
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={busyId === inst.id}
                              onClick={() => void handleMarkPaid(inst)}
                              className="h-8 text-xs gap-1"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Mark Paid
                            </Button>
                          </>
                        )}
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          disabled={busyId === inst.id}
                          onClick={() => void handleDeleteInstallment(inst.id)}
                          className="h-8 w-8 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </TabsContent>

          <TabsContent value="create" className="flex-1 overflow-y-auto space-y-4 mt-3 pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <Label className="text-xs font-bold">Student</Label>
                <Select value={selectedStudentId} onValueChange={setSelectedStudentId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose student…" />
                  </SelectTrigger>
                  <SelectContent>
                    {students.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.full_name} (Class {s.class}) — Pending ₹{s.pending_amount.toLocaleString('en-IN')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold">Number of Installments</Label>
                <Select value={splitCount} onValueChange={setSplitCount}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2">2 Installments</SelectItem>
                    <SelectItem value="3">3 Installments</SelectItem>
                    <SelectItem value="4">4 Installments</SelectItem>
                    <SelectItem value="6">6 Installments</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs font-bold">First Due Date</Label>
                  <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-bold">Gap (Days)</Label>
                  <Input
                    type="number"
                    min="7"
                    value={intervalDays}
                    onChange={(e) => setIntervalDays(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleGenerateSplit}>
                Auto-Split Pending Fee
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setDrafts((prev) => [
                    ...prev,
                    {
                      title: `Installment ${prev.length + 1}`,
                      amount_due: '2000',
                      due_date: startDate,
                    },
                  ])
                }
                className="gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Custom Row
              </Button>
            </div>

            {drafts.length > 0 && (
              <div className="space-y-2">
                {drafts.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <Input
                      className="col-span-5"
                      value={row.title}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, title: e.target.value } : r))
                        )
                      }
                      placeholder="Title"
                    />
                    <Input
                      className="col-span-3 font-numeric"
                      type="number"
                      value={row.amount_due}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, amount_due: e.target.value } : r))
                        )
                      }
                      placeholder="Amount"
                    />
                    <Input
                      className="col-span-3"
                      type="date"
                      value={row.due_date}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, due_date: e.target.value } : r))
                        )
                      }
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="col-span-1 text-destructive"
                      onClick={() => setDrafts((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}

                <Button
                  type="button"
                  disabled={savingPlan}
                  onClick={() => void handleSavePlan()}
                  className="w-full mt-2"
                >
                  {savingPlan ? 'Saving Schedule…' : 'Save Installment Schedule'}
                </Button>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

export default InstallmentPlansModal;
