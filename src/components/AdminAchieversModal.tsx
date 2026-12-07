import { useState } from 'react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Trophy, Upload, Trash2, Plus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { prepareDocumentFile, MAX_DOCUMENT_IMAGE_BYTES } from '@/utils/imageCompression';
import {
  uploadDocumentToStorage,
  fetchPublicAchievers,
  deleteR2Object,
} from '@/utils/r2Storage';

interface AdminAchieversModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const AdminAchieversModal = ({ isOpen, onClose }: AdminAchieversModalProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [studentName, setStudentName] = useState('');
  const [examName, setExamName] = useState('Navodaya');
  const [rankOrScore, setRankOrScore] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: achievers = [], isLoading, refetch } = useQuery({
    queryKey: ['public-achievers'],
    queryFn: fetchPublicAchievers,
    enabled: isOpen,
  });

  const handlePhotoSelect = async (raw: File | undefined, resetInput: () => void) => {
    if (!raw) return;
    try {
      const { file } = await prepareDocumentFile(raw, MAX_DOCUMENT_IMAGE_BYTES);
      setPhotoFile(file);
    } catch (err) {
      resetInput();
      toast({
        title: 'Photo Rejected',
        description: err instanceof Error ? err.message : 'Invalid photo',
        variant: 'destructive',
      });
    }
  };

  const handleAddAchiever = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !photoFile) {
      toast({
        title: 'Missing Details',
        description: 'Student name and photo are required.',
        variant: 'destructive',
      });
      return;
    }

    setSubmitting(true);
    try {
      const objectPath = `achievers/${Date.now()}_${photoFile.name}`;
      const uploadRes = await uploadDocumentToStorage(
        objectPath,
        photoFile,
        photoFile.type || 'image/jpeg'
      );

      const { error } = await supabase.from('achievers').insert({
        student_name: studentName.trim(),
        exam_name: examName,
        rank_or_score: rankOrScore.trim() || null,
        year: parseInt(year, 10) || new Date().getFullYear(),
        image_path: uploadRes.filePath,
      });

      if (error) throw error;

      toast({ title: 'Achiever Added', description: 'Published to the Results gallery.' });
      setStudentName('');
      setRankOrScore('');
      setPhotoFile(null);
      await queryClient.invalidateQueries({ queryKey: ['public-achievers'] });
      await refetch();
    } catch (err) {
      toast({
        title: 'Upload Failed',
        description: err instanceof Error ? err.message : 'Could not add achiever',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, imagePath: string) => {
    try {
      const { error } = await supabase.from('achievers').delete().eq('id', id);
      if (error) throw error;
      await deleteR2Object(imagePath);
      toast({ title: 'Removed', description: 'Achiever removed from gallery.' });
      await queryClient.invalidateQueries({ queryKey: ['public-achievers'] });
      await refetch();
    } catch (err) {
      toast({
        title: 'Delete Failed',
        description: err instanceof Error ? err.message : 'Could not delete achiever',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-3xl max-h-[88svh] overflow-y-auto rounded-[16px] p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-primary" />
            Manage Dynamic Achievers (Cloudflare R2)
          </DialogTitle>
          <DialogDescription>
            Upload new selected student achiever photos without rebuilding the web app or APK.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleAddAchiever} className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl border border-outline-variant bg-surface-container-low">
          <div className="space-y-1">
            <Label>Student Name *</Label>
            <Input
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Enter achiever name"
              required
            />
          </div>

          <div className="space-y-1">
            <Label>Exam Cleared *</Label>
            <Select value={examName} onValueChange={setExamName}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Navodaya">Navodaya</SelectItem>
                <SelectItem value="Sainik">Sainik</SelectItem>
                <SelectItem value="Morarji">Morarji</SelectItem>
                <SelectItem value="Kittur">Kittur</SelectItem>
                <SelectItem value="RMS">RMS</SelectItem>
                <SelectItem value="Alvas">Alvas</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Rank / Score (Optional)</Label>
            <Input
              value={rankOrScore}
              onChange={(e) => setRankOrScore(e.target.value)}
              placeholder="E.g. Selected · AIR 42"
            />
          </div>

          <div className="space-y-1">
            <Label>Year</Label>
            <Input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="font-numeric"
            />
          </div>

          <div className="space-y-1 sm:col-span-2">
            <Label>Achiever Photo * (Auto-compressed)</Label>
            <Input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const el = e.currentTarget;
                void handlePhotoSelect(e.target.files?.[0], () => {
                  el.value = '';
                });
              }}
              required
            />
          </div>

          <div className="sm:col-span-2 flex justify-end pt-1">
            <Button type="submit" disabled={submitting} className="gap-2 w-full sm:w-auto">
              {submitting ? <Upload className="h-4 w-4 animate-pulse" /> : <Plus className="h-4 w-4" />}
              {submitting ? 'Uploading to R2…' : 'Add Achiever'}
            </Button>
          </div>
        </form>

        <div className="space-y-2 pt-2">
          <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
            Published R2 Achievers ({achievers.length})
          </p>
          {isLoading ? (
            <p className="text-sm text-on-surface-variant py-6 text-center">Loading achievers…</p>
          ) : achievers.length === 0 ? (
            <p className="text-sm text-on-surface-variant py-6 text-center border border-dashed border-outline-variant rounded-xl">
              No R2 achievers uploaded yet. The Results page still displays the built-in archive below.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {achievers.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-outline-variant bg-surface-container-low"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={item.image_url}
                      alt={item.student_name}
                      className="h-12 w-12 rounded-lg object-cover border border-outline-variant shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-on-surface truncate">{item.student_name}</p>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <Badge variant="success" className="text-[10px]">
                          {item.exam_name}
                        </Badge>
                        {item.rank_or_score && (
                          <span className="text-[11px] text-on-surface-variant truncate">
                            {item.rank_or_score}
                          </span>
                        )}
                        {item.year && (
                          <span className="text-[10px] font-numeric text-on-surface-variant">
                            · {item.year}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="text-destructive shrink-0"
                    onClick={() => void handleDelete(item.id, item.image_path)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default AdminAchieversModal;
