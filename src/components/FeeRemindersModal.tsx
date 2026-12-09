import { useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { BellRing, Check, MessageCircle, Search, Send } from 'lucide-react';
import { ACADEMY_CONFIG } from '@/config/academy';
import { triggerPushNotification } from '@/utils/pushNotifications';

export interface FeeReminderStudent {
  id: string;
  full_name: string;
  class: string;
  contact_number: string;
  total_fees: number;
  paid_amount: number;
  pending_amount: number;
  payment_status: string;
}

interface FeeRemindersModalProps {
  students: FeeReminderStudent[];
  isOpen: boolean;
  onClose: () => void;
}

const FeeRemindersModal = ({ students, isOpen, onClose }: FeeRemindersModalProps) => {
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState<'bilingual' | 'english'>('bilingual');
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});

  const dueStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students
      .filter((s) => s.pending_amount > 0)
      .filter(
        (s) =>
          !query ||
          s.full_name.toLowerCase().includes(query) ||
          s.class.toLowerCase().includes(query) ||
          s.contact_number.includes(query)
      )
      .sort((a, b) => b.pending_amount - a.pending_amount);
  }, [students, search]);

  const totalOutstanding = useMemo(
    () => dueStudents.reduce((sum, s) => sum + s.pending_amount, 0),
    [dueStudents]
  );

  const buildReminderText = (student: FeeReminderStudent) => {
    const paidStr = student.paid_amount.toLocaleString('en-IN');
    const dueStr = student.pending_amount.toLocaleString('en-IN');
    const totalStr = student.total_fees.toLocaleString('en-IN');

    if (language === 'english') {
      return `Dear Parent,

This is a gentle fee reminder from *${ACADEMY_CONFIG.name}*.

Student: *${student.full_name}* (Class ${student.class})
Total Fees: ₹${totalStr}
Paid: ₹${paidStr}
Pending Balance: *₹${dueStr}*

Kindly clear the pending fee at your earliest convenience. Please ignore if already paid.

Regards,
${ACADEMY_CONFIG.name}
${ACADEMY_CONFIG.addressShort}
Contact: ${ACADEMY_CONFIG.phonesDisplay}`;
    }

    return `ನಮಸ್ಕಾರ 🙏
*${ACADEMY_CONFIG.name}* ದಿಂದ ಶುಲ್ಕ ಬಾಕಿ ಜ್ಞಾಪನೆ:

🧒 ವಿದ್ಯಾರ್ಥಿ ಹೆಸರು: *${student.full_name}* (Class ${student.class})
📘 ಒಟ್ಟು ಶುಲ್ಕ: ₹${totalStr}
✅ ಪಾವತಿಸಿದ ಮೊತ್ತ: ₹${paidStr}
⏳ ಬಾಕಿ ಮೊತ್ತ: *₹${dueStr}*

ದಯವಿಟ್ಟು ಬಾಕಿ ಶುಲ್ಕವನ್ನು ಶೀಘ್ರದಲ್ಲಿ ಪಾವತಿಸಲು ವಿನಂತಿ. (ಈಗಾಗಲೇ ಪಾವತಿಸಿದ್ದರೆ ದಯವಿಟ್ಟು ನಿರ್ಲಕ್ಷಿಸಿ.)

ಧನ್ಯವಾದಗಳು,
*${ACADEMY_CONFIG.name}*
📍 ${ACADEMY_CONFIG.addressShort}
📞 ${ACADEMY_CONFIG.phonesDisplay}`;
  };

  const handleSendReminder = (student: FeeReminderStudent) => {
    const cleanPhone = (student.contact_number || '').replace(/\D/g, '').slice(-10);
    if (cleanPhone.length < 10) return;

    const text = encodeURIComponent(buildReminderText(student));
    window.open(`https://wa.me/91${cleanPhone}?text=${text}`, '_blank', 'noopener,noreferrer');
    void triggerPushNotification({
      title: 'Fee Due Reminder',
      body: `Pending fee balance of ₹${student.pending_amount.toLocaleString('en-IN')} is due.`,
      targetRole: 'student',
      studentId: student.id,
      data: { type: 'fee_reminder' },
    });
    setSentIds((prev) => ({ ...prev, [student.id]: true }));
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-2xl max-h-[88svh] overflow-hidden rounded-[16px] p-4 sm:p-6 flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-on-surface">
            <BellRing className="h-5 w-5 text-primary" />
            Pending Fee WhatsApp Reminders
          </DialogTitle>
          <DialogDescription>
            {dueStudents.length} students with ₹{totalOutstanding.toLocaleString('en-IN')} total pending balance.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-on-surface-variant" />
            <Input
              placeholder="Search due students by name, class, or mobile…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9 text-sm"
            />
          </div>
          <div className="flex items-center gap-1.5 rounded-[8px] border border-outline-variant bg-surface-container-low p-1 shrink-0">
            <Button
              type="button"
              size="sm"
              variant={language === 'bilingual' ? 'default' : 'ghost'}
              onClick={() => setLanguage('bilingual')}
              className="h-7 px-2.5 text-xs"
            >
              Kannada + Eng
            </Button>
            <Button
              type="button"
              size="sm"
              variant={language === 'english' ? 'default' : 'ghost'}
              onClick={() => setLanguage('english')}
              className="h-7 px-2.5 text-xs"
            >
              English
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-0.5 min-h-[200px] max-h-[50vh]">
          {dueStudents.length === 0 ? (
            <div className="text-center py-10 text-sm text-on-surface-variant">
              All filtered students are cleared — no pending fee reminders needed.
            </div>
          ) : (
            dueStudents.map((student) => {
              const hasPhone = (student.contact_number || '').replace(/\D/g, '').length >= 10;
              const isSent = Boolean(sentIds[student.id]);
              return (
                <div
                  key={student.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-outline-variant bg-surface-container-low"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-semibold text-sm text-on-surface truncate">
                        {student.full_name}
                      </h4>
                      <Badge variant="outline" className="text-[10px]">
                        Class {student.class}
                      </Badge>
                      {isSent && (
                        <Badge variant="success" className="text-[10px] gap-1">
                          <Check className="h-3 w-3" /> Opened
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant font-numeric mt-0.5">
                      Due: <span className="font-bold text-destructive">₹{student.pending_amount.toLocaleString('en-IN')}</span>
                      {' · '}Total: ₹{student.total_fees.toLocaleString('en-IN')}
                      {' · '}{student.contact_number || 'No mobile'}
                    </p>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    disabled={!hasPhone}
                    onClick={() => handleSendReminder(student)}
                    className="bg-success text-success-foreground hover:bg-success/90 gap-1.5 shrink-0"
                  >
                    {hasPhone ? <Send className="h-3.5 w-3.5" /> : <MessageCircle className="h-3.5 w-3.5" />}
                    {hasPhone ? (isSent ? 'Send Again' : 'Remind on WhatsApp') : 'No Phone'}
                  </Button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex justify-end pt-3 border-t border-outline-variant">
          <Button type="button" variant="outline" onClick={onClose}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default FeeRemindersModal;
