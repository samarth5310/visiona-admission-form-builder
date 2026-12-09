import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Megaphone, Pin, PinOff, Trash2, Plus, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { triggerPushNotification } from '@/utils/pushNotifications';

const CATEGORIES = ['General', 'Exam', 'Holiday', 'Syllabus'] as const;
const TARGET_CLASSES = ['All', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'] as const;

const getCategoryVariant = (category: string) => {
  switch (category) {
    case 'Exam':
      return 'destructive' as const;
    case 'Holiday':
      return 'success' as const;
    case 'Syllabus':
      return 'secondary' as const;
    default:
      return 'outline' as const;
  }
};

const AdminNoticeBoardPanel = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<string>('General');
  const [targetClass, setTargetClass] = useState<string>('All');
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data: notices = [], isLoading } = useQuery({
    queryKey: ['admin-announcements'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('announcements')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) return [];
      return data || [];
    },
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-announcements'] });
    queryClient.invalidateQueries({ queryKey: ['student-announcements'] });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      toast({
        title: 'Missing fields',
        description: 'Please enter both a notice title and message.',
        variant: 'destructive',
      });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('announcements').insert({
        title: title.trim(),
        message: message.trim(),
        category,
        target_class: targetClass,
        is_pinned: isPinned,
        is_active: true,
        created_by: user?.name || user?.email || 'Academy Staff',
      });

      if (error) throw error;

      void triggerPushNotification({
        title: `Notice: ${title.trim()}`,
        body: message.trim().slice(0, 140),
        targetRole: 'student',
        targetClass,
        data: { type: 'notice' },
      });

      toast({
        title: 'Notice Published',
        description: 'Students can now view this notice in their portal.',
      });
      setTitle('');
      setMessage('');
      setCategory('General');
      setTargetClass('All');
      setIsPinned(false);
      setShowForm(false);
      invalidateAll();
    } catch (err) {
      toast({
        title: 'Failed to publish notice',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePin = async (id: string, currentPinned: boolean) => {
    setBusyId(id);
    try {
      const { error } = await supabase
        .from('announcements')
        .update({ is_pinned: !currentPinned })
        .eq('id', id);
      if (error) throw error;
      invalidateAll();
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Could not update notice.',
        variant: 'destructive',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const { error } = await supabase
        .from('announcements')
        .delete()
        .eq('id', id);
      if (error) throw error;
      toast({ title: 'Notice deleted' });
      invalidateAll();
    } catch (err) {
      toast({
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Could not delete notice.',
        variant: 'destructive',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-[8px] bg-secondary-container/20 text-secondary">
            <Megaphone className="h-4 w-4" />
          </div>
          <div>
            <CardTitle className="text-lg">Student Notice Board</CardTitle>
            <p className="text-xs text-on-surface-variant">
              Post exam dates, holiday notices, and syllabus updates for students
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant={showForm ? 'outline' : 'default'}
          onClick={() => setShowForm((prev) => !prev)}
          className="gap-1.5 w-full sm:w-auto"
        >
          {showForm ? (
            <>
              <X className="h-4 w-4" />
              Cancel
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              Post Notice
            </>
          )}
        </Button>
      </CardHeader>

      <CardContent className="space-y-4">
        {showForm && (
          <form
            onSubmit={handleCreate}
            className="p-4 rounded-[12px] border border-outline-variant bg-surface-container-low space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1 space-y-1">
                <Label htmlFor="notice-category" className="text-xs font-bold">
                  Category
                </Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger id="notice-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="sm:col-span-1 space-y-1">
                <Label htmlFor="notice-target" className="text-xs font-bold">
                  Target Class
                </Label>
                <Select value={targetClass} onValueChange={setTargetClass}>
                  <SelectTrigger id="notice-target">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TARGET_CLASSES.map((cls) => (
                      <SelectItem key={cls} value={cls}>
                        {cls === 'All' ? 'All Classes' : `Class ${cls}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="sm:col-span-1 flex items-end">
                <Button
                  type="button"
                  variant={isPinned ? 'default' : 'outline'}
                  onClick={() => setIsPinned((prev) => !prev)}
                  className="w-full gap-1.5"
                >
                  <Pin className="h-4 w-4" />
                  {isPinned ? 'Pinned to Top' : 'Pin Notice'}
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="notice-title" className="text-xs font-bold">
                Notice Title
              </Label>
              <Input
                id="notice-title"
                placeholder="e.g. Navodaya Mock Exam on Sunday 10 AM"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="notice-message" className="text-xs font-bold">
                Details
              </Label>
              <Textarea
                id="notice-message"
                placeholder="Write clear instructions, timings, or syllabus topics…"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                required
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={submitting} className="gap-1.5">
                {submitting ? 'Publishing…' : 'Publish to Student Portal'}
              </Button>
            </div>
          </form>
        )}

        {isLoading ? (
          <p className="text-sm text-on-surface-variant py-4 text-center">Loading notices…</p>
        ) : notices.length === 0 ? (
          <div className="p-6 text-center rounded-[12px] border border-dashed border-outline-variant text-sm text-on-surface-variant">
            No notices posted yet. Click <strong>Post Notice</strong> to share updates with students.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {notices.map((notice) => (
              <div
                key={notice.id}
                className="p-3.5 rounded-[12px] border border-outline-variant bg-surface-container-low flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {notice.is_pinned && (
                      <Badge variant="default" className="text-[10px] gap-1">
                        <Pin className="h-2.5 w-2.5" />
                        Pinned
                      </Badge>
                    )}
                    <Badge variant={getCategoryVariant(notice.category)} className="text-[10px]">
                      {notice.category}
                    </Badge>
                    <Badge variant="outline" className="text-[10px]">
                      {notice.target_class === 'All' ? 'All Classes' : `Class ${notice.target_class}`}
                    </Badge>
                    <span className="text-[11px] font-numeric text-on-surface-variant">
                      {formatDistanceToNow(new Date(notice.created_at), { addSuffix: true })}
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-on-surface">{notice.title}</h4>
                  <p className="text-xs text-on-surface-variant leading-relaxed whitespace-pre-line">
                    {notice.message}
                  </p>
                  {notice.created_by && (
                    <p className="text-[11px] text-on-surface-variant/80">
                      Posted by {notice.created_by}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start">
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={busyId === notice.id}
                    onClick={() => handleTogglePin(notice.id, notice.is_pinned)}
                    title={notice.is_pinned ? 'Unpin notice' : 'Pin notice'}
                    className="h-10 w-10"
                  >
                    {notice.is_pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    disabled={busyId === notice.id}
                    onClick={() => handleDelete(notice.id)}
                    title="Delete notice"
                    className="h-10 w-10 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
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

export default AdminNoticeBoardPanel;
