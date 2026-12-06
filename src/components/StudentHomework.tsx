import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, ExternalLink, Calendar, User, FileText } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { safeStorage } from '@/utils/safeStorage';
import BrandLoader from './BrandLoader';

interface HomeworkItem {
  id: string;
  title: string;
  subject: string;
  description: string;
  google_drive_link: string;
  assigned_by: string;
  assigned_to_class: string;
  assigned_to_students: string[];
  created_at: string;
}

const StudentHomework = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const studentStr = safeStorage.getItem('visiona_student_data');
  const student = studentStr ? (() => { try { return JSON.parse(studentStr); } catch { return null; } })() : null;

  const { data: homework = [], isLoading: loading } = useQuery({
    queryKey: ['student-homework', student?.id, student?.class],
    enabled: Boolean(student?.id),
    queryFn: async (): Promise<HomeworkItem[]> => {
      const { data, error } = await supabase
        .from('homework')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        toast({
          title: "Error",
          description: "Failed to fetch homework assignments",
          variant: "destructive",
        });
        throw error;
      }

      return (data || []).filter((hw) => {
        const isClassAssignment = hw.assigned_to_class === student.class;
        const isIndividualAssignment =
          Array.isArray(hw.assigned_to_students) && hw.assigned_to_students.includes(student.id);
        return isClassAssignment || isIndividualAssignment;
      });
    },
  });

  useEffect(() => {
    let mounted = true;
    const channelId = Math.random().toString(36).substring(7);
    const channel = supabase
      .channel(`homework-changes-${channelId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'homework' },
        () => {
          if (mounted) void queryClient.invalidateQueries({ queryKey: ['student-homework'] });
        }
      )
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const handleOpenLink = (link: string | null | undefined) => {
    if (!link || typeof link !== 'string') {
      toast({
        title: "Invalid Link",
        description: "This homework does not have a valid Google Drive link.",
        variant: "destructive",
      });
      return;
    }

    // Extract file ID from Google Drive link if needed
    let finalLink = link;

    // If it's a sharing link, convert to direct view link
    if (link.includes('drive.google.com/file/d/')) {
      const fileId = link.match(/file\/d\/([a-zA-Z0-9_-]+)/)?.[1];
      if (fileId) {
        finalLink = `https://drive.google.com/file/d/${fileId}/view`;
      }
    }

    window.open(finalLink, '_blank', 'noopener,noreferrer');
  };

  if (loading) {
    return <BrandLoader size="sm" className="py-12" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display-md text-on-surface">Homework Assignments</h2>
          <p className="text-sm text-on-surface-variant">Open and review your class assignments</p>
        </div>
      </div>

      {homework.length === 0 ? (
        <Card className="border-dashed bg-surface-container-low">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="p-4 rounded-full bg-primary-container/15 text-primary mb-4">
              <BookOpen className="h-7 w-7" />
            </div>
            <h3 className="font-headline text-xl font-bold text-on-surface">No assignments yet</h3>
            <p className="text-sm text-on-surface-variant text-center max-w-sm mt-2">
              You are all caught up. New homework links will appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {homework.map((item) => (
            <Card key={item.id} className="overflow-hidden hover:border-primary transition-colors duration-100">
              <div className="h-1.5 bg-primary" />
              <CardContent className="p-5">
                <div className="flex justify-between items-start mb-4">
                  <div className="p-2 rounded-[8px] bg-primary-container/15 text-primary">
                    <FileText className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface">
                    {item.subject}
                  </span>
                </div>

                <h3 className="font-bold text-lg text-on-surface mb-1.5 line-clamp-1">
                  {item.title}
                </h3>

                <p className="text-sm text-on-surface-variant mb-4 line-clamp-2 h-10">
                  {item.description || "No description provided."}
                </p>

                <div className="flex items-center gap-4 text-xs text-on-surface-variant mb-5">
                  <div className="flex items-center gap-1">
                    <User className="h-3.5 w-3.5" />
                    <span>{item.assigned_by}</span>
                  </div>
                  <div className="flex items-center gap-1 font-numeric">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{new Date(item.created_at).toLocaleDateString('en-IN')}</span>
                  </div>
                </div>

                <Button onClick={() => handleOpenLink(item.google_drive_link)} className="w-full">
                  <ExternalLink className="h-4 w-4" />
                  Open assignment
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default StudentHomework;
