import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Bell, Send, Trash2 } from 'lucide-react';
import { useNotifications } from '@/contexts/NotificationContext';
import { triggerPushNotification } from '@/utils/pushNotifications';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDistanceToNow } from 'date-fns';

export function AdminNotificationDialog() {
    const { sendNotification, notifications, deleteNotification, refreshNotifications } = useNotifications();
    const [open, setOpen] = useState(false);
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            void refreshNotifications();
        }
    }, [open]);

    const handleSend = async () => {
        if (!message) return;
        setLoading(true);
        try {
            // Always send to 'all' (in-app + Firebase push)
            await sendNotification(message, 'all', '');
            void triggerPushNotification({
                title: 'Visiona Education Academy',
                body: message.trim().slice(0, 160),
                targetRole: 'student',
                data: { type: 'general_alert' },
            });
            setMessage('');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full relative">
                    <Bell className="h-5 w-5 text-on-surface-variant" />
                    <span className="absolute top-2 right-2 w-2 h-2 bg-primary rounded-full"></span>
                </Button>
            </DialogTrigger>
            <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-[500px] max-h-[88svh] overflow-y-auto rounded-2xl p-4 sm:p-6">
                <DialogHeader>
                    <DialogTitle>Notifications</DialogTitle>
                    <DialogDescription>Send notifications to students or view notification history.</DialogDescription>
                </DialogHeader>

                <Tabs defaultValue="send" className="w-full">
                    <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="send">Send New</TabsTrigger>
                        <TabsTrigger value="history">Sent History</TabsTrigger>
                    </TabsList>

                    <TabsContent value="send" className="space-y-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="message">Message</Label>
                            <Textarea
                                id="message"
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                placeholder="Type your notification here..."
                                className="min-h-[100px]"
                            />
                        </div>
                        <div className="text-sm text-on-surface-variant">
                            This sends an in-app alert and a Firebase push notification to all student Android apps.
                        </div>
                        <div className="flex justify-end">
                            <Button onClick={handleSend} disabled={loading || !message}>
                                {loading ? 'Sending...' : <><Send className="mr-2 h-4 w-4" /> Send Notification</>}
                            </Button>
                        </div>
                    </TabsContent>

                    <TabsContent value="history">
                        <ScrollArea className="h-[300px] w-full rounded-md border p-4">
                            {notifications.length === 0 ? (
                                <div className="text-center text-sm text-on-surface-variant py-8">
                                    No notifications sent yet.
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {notifications.map((notification) => (
                                        <div key={notification.id} className="flex items-start justify-between p-3 border border-outline-variant rounded-xl bg-surface-container-low">
                                            <div className="space-y-1">
                                                <p className="text-sm font-medium leading-none text-on-surface">{notification.message}</p>
                                                <p className="text-xs text-on-surface-variant">
                                                    {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                                                </p>
                                            </div>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-destructive hover:bg-destructive-container/40"
                                                onClick={() => deleteNotification(notification.id)}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </ScrollArea>
                    </TabsContent>
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}
