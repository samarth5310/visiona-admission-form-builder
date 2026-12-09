
import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { MessageCircle, Edit3, Send } from 'lucide-react';
import { ACADEMY_CONFIG } from '@/config/academy';

interface WhatsAppMessagingProps {
  studentName: string;
  amountPaid: number;
  paymentDate: string;
  paymentType: string;
  dueAmount: number;
  phoneNumber: string;
  isOpen: boolean;
  onClose: () => void;
}

const WhatsAppMessaging = ({
  studentName,
  amountPaid,
  paymentDate,
  paymentType,
  dueAmount,
  phoneNumber,
  isOpen,
  onClose
}: WhatsAppMessagingProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [customMessage, setCustomMessage] = useState('');

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const formatCurrency = (amount: number) => {
    return amount.toLocaleString('en-IN');
  };

  const getDefaultMessage = () => {
    if (paymentType === "General Communication") {
      return `ನಮಸ್ಕಾರ 🙏

ಇದು **VISIONA EDUCATION ACADEMY** ಯಿಂದ ಸಂದೇಶ.

🧒 ವಿದ್ಯಾರ್ಥಿ ಹೆಸರು: ${studentName}
📚 ಸಂಸ್ಥೆಯ ಮಾಹಿತಿ ಅಥವಾ ನವೀಕರಣಗಳ ಬಗ್ಗೆ ನಿಮ್ಮೊಂದಿಗೆ ಸಂಪರ್ಕದಲ್ಲಿರಲು ಈ ಸಂದೇಶವನ್ನು ಕಳುಹಿಸುತ್ತಿದ್ದೇವೆ.

ಯಾವುದೇ ಪ್ರಶ್ನೆಗಳಿಗೆ ನಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸಿ.

ಧನ್ಯವಾದಗಳು,
**VISIONA EDUCATION ACADEMY**
📍 ${ACADEMY_CONFIG.addressShort}
📞 ಸಂಪರ್ಕಿಸಿ: ${ACADEMY_CONFIG.phonesDisplay}`;
    }

    return `ನಮಸ್ಕಾರ 🙏
ನಿಮ್ಮ ಮಗ/ಮಗುವಿನ ಫೀಸ್ ಪಾವತಿಯನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ ✅

🧒 ವಿದ್ಯಾರ್ಥಿ ಹೆಸರು: ${studentName}
💰 ಪಾವತಿಸಿದ ಮೊತ್ತ: ₹${formatCurrency(amountPaid)}
📅 ಪಾವತಿ ದಿನಾಂಕ: ${formatDate(paymentDate)}
💼 ಮಾಸ / ಸಂಪೂರ್ಣ ಪಾವತಿ: ${paymentType}
📊 ಬಾಕಿ ಮೊತ್ತ: ₹${formatCurrency(dueAmount)}

ಧನ್ಯವಾದಗಳು,
**VISIONA EDUCATION ACADEMY**
📍 ${ACADEMY_CONFIG.addressShort}
📞 ಸಂಪರ್ಕಿಸಿ: ${ACADEMY_CONFIG.phonesDisplay}`;
  };

  const handleSendWhatsApp = () => {
    const message = isEditing ? customMessage : getDefaultMessage();
    const encodedMessage = encodeURIComponent(message);
    const cleanPhoneNumber = phoneNumber.replace(/[^0-9]/g, '');
    const whatsappUrl = `https://wa.me/91${cleanPhoneNumber}?text=${encodedMessage}`;

    window.open(whatsappUrl, '_blank');
    onClose();
  };

  const handleEditMessage = () => {
    setCustomMessage(getDefaultMessage());
    setIsEditing(true);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-lg max-h-[88svh] overflow-y-auto scrollbar-hide rounded-[16px] border border-outline-variant p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-on-surface text-lg sm:text-xl">
            <MessageCircle className="h-5 w-5 text-primary" />
            Send WhatsApp Message
          </DialogTitle>
          <DialogDescription className="sr-only">
            Compose and send a WhatsApp message to the student.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant">
            <p className="text-xs uppercase tracking-wider text-primary font-semibold">Sending to</p>
            <p className="font-semibold text-on-surface text-sm sm:text-base mt-0.5">{studentName}</p>
            <p className="text-xs sm:text-sm text-on-surface-variant font-numeric break-all">+91 {phoneNumber}</p>
          </div>

          <div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
              <Label className="text-on-surface font-medium text-sm sm:text-base">Message Preview</Label>
              {!isEditing && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleEditMessage}
                  className="flex items-center gap-1 text-primary hover:bg-surface-container-high w-fit"
                >
                  <Edit3 className="h-3 w-3" />
                  <span className="text-xs sm:text-sm">Edit</span>
                </Button>
              )}
            </div>

            {isEditing ? (
              <Textarea
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                rows={8}
                className="text-xs sm:text-sm font-mono bg-surface-container-low border-outline-variant text-on-surface focus:border-primary"
                placeholder="Edit your WhatsApp message..."
              />
            ) : (
              <div className="p-3 bg-surface-container-low border border-outline-variant rounded-xl text-xs sm:text-sm text-on-surface font-mono whitespace-pre-wrap max-h-48 sm:max-h-64 overflow-y-auto scrollbar-hide">
                {getDefaultMessage()}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="w-full sm:flex-1 text-sm"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSendWhatsApp}
              className="w-full sm:flex-1 bg-success text-success-foreground hover:bg-success/90 flex items-center justify-center gap-2 text-sm"
            >
              <Send className="h-4 w-4" />
              Send WhatsApp
            </Button>
          </div>

          {isEditing && (
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsEditing(false);
                  setCustomMessage('');
                }}
                className="w-full sm:flex-1 text-on-surface-variant hover:bg-surface-container-high text-xs sm:text-sm"
              >
                Cancel Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCustomMessage(getDefaultMessage())}
                className="w-full sm:flex-1 text-xs sm:text-sm"
              >
                Reset to Default
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default WhatsAppMessaging;
