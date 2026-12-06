import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QRCodeSVG } from 'qrcode.react';
import { generateUPIUri } from '@/utils/upiUtils';
import { Copy, Check, ExternalLink, ShieldCheck } from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

interface UPIPaymentSheetProps {
    isOpen: boolean;
    onClose: () => void;
    amount: number;
    upiId: string;
    merchantName: string;
    studentName: string;
    onPaymentSubmitted: (transactionId: string) => void;
}

const UPIPaymentSheet = ({
    isOpen,
    onClose,
    amount,
    upiId,
    merchantName,
    studentName,
    onPaymentSubmitted
}: UPIPaymentSheetProps) => {
    const [transactionId, setTransactionId] = useState('');
    const [copied, setCopied] = useState(false);
    const [isPaymentLaunched, setIsPaymentLaunched] = useState(false);
    const [launchTime, setLaunchTime] = useState<number | null>(null);
    const [paymentStatus, setPaymentStatus] = useState<'idle' | 'processing' | 'cancelled' | 'success'>('idle');
    const { toast } = useToast();

    const upiUri = generateUPIUri(upiId, merchantName, amount, `FEES-${Date.now()}`);

    useEffect(() => {
        const handleFocus = () => {
            if (isPaymentLaunched && launchTime) {
                const duration = (Date.now() - launchTime) / 1000;

                // If returned within 8 seconds, it's usually a cancellation or failure to open
                if (duration < 8) {
                    setPaymentStatus('cancelled');
                    toast({
                        title: "Payment Cancelled?",
                        description: "It looks like you returned very quickly. If the payment failed, please try again.",
                        variant: "destructive"
                    });
                } else {
                    setPaymentStatus('processing');
                    toast({
                        title: "Payment in Progress",
                        description: "Please enter the 12-digit UTR/Transaction ID from your app to confirm.",
                    });
                }
                setIsPaymentLaunched(false);
                setLaunchTime(null);
            }
        };

        window.addEventListener('focus', handleFocus);
        return () => window.removeEventListener('focus', handleFocus);
    }, [isPaymentLaunched, launchTime, toast]);

    const handleLaunchApp = () => {
        setIsPaymentLaunched(true);
        setLaunchTime(Date.now());
        setPaymentStatus('processing');
        window.location.href = upiUri;
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(upiId);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast({
            description: "UPI ID copied to clipboard",
        });
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!transactionId.trim()) {
            toast({
                title: "Transaction ID Required",
                description: "Please enter the Transaction ID/UTR from your payment app.",
                variant: "destructive"
            });
            return;
        }
        onPaymentSubmitted(transactionId);
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-md max-h-[88svh] overflow-y-auto rounded-[16px] p-0 bg-surface-container-lowest dark:bg-surface-container-high border border-outline-variant shadow-sheet">
                <div className={`p-6 text-center transition-colors duration-150 ${paymentStatus === 'cancelled' ? 'bg-destructive text-destructive-foreground' : 'bg-upi text-upi-foreground'}`}>
                    <DialogHeader>
                        <DialogTitle className="font-headline text-2xl font-bold text-current mb-1">
                            {paymentStatus === 'cancelled' ? 'Payment interrupted' : 'Direct UPI payment'}
                        </DialogTitle>
                        <DialogDescription className="text-current/80">
                            {paymentStatus === 'cancelled' ? 'Please retry or enter your UTR if debited' : merchantName}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="mt-4">
                        <span className="text-xs opacity-85 uppercase tracking-wider font-bold">Amount to pay</span>
                        <div className="font-numeric text-4xl font-bold mt-1">₹{amount.toLocaleString()}</div>
                    </div>
                </div>

                <div className="p-5 sm:p-6 space-y-5">
                    {/* Direct Pay Button */}
                    <div className="space-y-2.5">
                        <Button
                            variant={paymentStatus === 'cancelled' ? 'destructive' : 'upi'}
                            className="w-full h-12 text-base gap-2.5"
                            onClick={handleLaunchApp}
                        >
                            <ExternalLink className="h-5 w-5" />
                            {paymentStatus === 'cancelled' ? 'Retry UPI payment' : 'Launch UPI pay app'}
                        </Button>
                        <div className="flex items-center justify-between text-xs text-on-surface-variant px-1">
                            <span className="font-numeric truncate">UPI: {upiId}</span>
                            <button
                                type="button"
                                onClick={handleCopy}
                                className="inline-flex items-center gap-1 font-bold text-primary hover:underline shrink-0"
                            >
                                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                {copied ? 'Copied' : 'Copy ID'}
                            </button>
                        </div>
                    </div>

                    <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                            <span className="w-full border-t border-outline-variant"></span>
                        </div>
                        <div className="relative flex justify-center text-[11px] uppercase tracking-wider font-bold">
                            <span className="bg-surface-container-lowest dark:bg-surface-container-high px-3 text-on-surface-variant">
                                Or scan QR code
                            </span>
                        </div>
                    </div>

                    {/* QR Code Section */}
                    <div className="hidden sm:flex flex-col items-center">
                        <div className="p-3.5 bg-white rounded-[12px] border border-outline-variant">
                            <QRCodeSVG value={upiUri} size={168} level="H" />
                        </div>
                    </div>

                    {/* Submission Form */}
                    <div className="space-y-3 pt-1">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-primary uppercase tracking-wider">Step 2: Confirm transaction</span>
                            {paymentStatus === 'processing' && (
                                <Badge variant="warning" className="text-[10px]">Waiting for UTR</Badge>
                            )}
                        </div>
                        <form onSubmit={handleSubmit} className="space-y-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="utr" className="text-xs font-bold text-on-surface-variant uppercase">
                                    12-digit UTR / Transaction ID
                                </Label>
                                <Input
                                    id="utr"
                                    placeholder="XXXX XXXX XXXX"
                                    value={transactionId}
                                    onChange={(e) => setTransactionId(e.target.value)}
                                    className="h-11 text-base font-numeric tracking-widest"
                                />
                            </div>
                            <Button className="w-full h-11">
                                <ShieldCheck className="h-4 w-4" />
                                Submit UTR for verification
                            </Button>
                        </form>
                        <p className="text-xs text-on-surface-variant text-center">
                            Office verification usually completes within 6 hours.
                        </p>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default UPIPaymentSheet;
