
import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { triggerPushNotification } from "@/utils/pushNotifications";
import { Plus, BookOpen, Edit2, Trash2, ExternalLink, Users, GraduationCap } from 'lucide-react';
import { StatusBadge } from '@/components/ui/status-badge';

interface HomeworkFormData {
  title: string;
  subject: string;
  description: string;
  google_drive_link: string;
  assigned_to_class: string;
  assigned_to_students: string[];
  assignment_type: 'class' | 'individual';
}

interface Student {
  id: string;
  full_name: string;
  class: string;
}

interface HomeworkItem {
  id: string;
  title: string;
  subject: string;
  description: string;
  google_drive_link: string;
  assigned_to_class: string;
  assigned_to_students: string[];
  assigned_by: string;
  created_at: string;
}

const AdminHomework = () => {
  const [formData, setFormData] = useState<HomeworkFormData>({
    title: '',
    subject: '',
    description: '',
    google_drive_link: '',
    assigned_to_class: '',
    assigned_to_students: [],
    assignment_type: 'class'
  });

  const [homework, setHomework] = useState<HomeworkItem[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: homeworkPayload, refetch: refetchHomeworkData } = useQuery({
    queryKey: ['admin-homework-data'],
    queryFn: async () => {
      const [hwRes, studentsRes] = await Promise.all([
        supabase.from('homework').select('*').order('created_at', { ascending: false }),
        supabase.from('applications').select('id, full_name, class').order('full_name'),
      ]);

      if (hwRes.error) throw hwRes.error;
      if (studentsRes.error) throw studentsRes.error;

      const studentsList = studentsRes.data || [];
      const uniqueClasses = [...new Set(studentsList.map((s) => s.class))].sort();

      return {
        homework: hwRes.data || [],
        students: studentsList,
        classes: uniqueClasses,
      };
    },
  });

  useEffect(() => {
    if (homeworkPayload) {
      setHomework(homeworkPayload.homework);
      setStudents(homeworkPayload.students);
      setClasses(homeworkPayload.classes);
    }
  }, [homeworkPayload]);

  useEffect(() => {
    if (formData.assignment_type === 'individual' && formData.assigned_to_class) {
      const filtered = students.filter(student => student.class === formData.assigned_to_class);
      setFilteredStudents(filtered);
    }
  }, [formData.assigned_to_class, formData.assignment_type, students]);

  const fetchHomework = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin-homework-data'] });
    await refetchHomeworkData();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim() || !formData.subject.trim() || !formData.google_drive_link.trim()) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    if (formData.assignment_type === 'class' && !formData.assigned_to_class) {
      toast({
        title: "Validation Error",
        description: "Please select a class",
        variant: "destructive",
      });
      return;
    }

    if (formData.assignment_type === 'individual' && formData.assigned_to_students.length === 0) {
      toast({
        title: "Validation Error",
        description: "Please select at least one student",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const homeworkData = {
        title: formData.title.trim(),
        subject: formData.subject.trim(),
        description: formData.description.trim(),
        google_drive_link: formData.google_drive_link.trim(),
        assigned_to_class: formData.assignment_type === 'class' ? formData.assigned_to_class : '',
        assigned_to_students: formData.assignment_type === 'individual' ? formData.assigned_to_students : null,
        assigned_by: 'Admin'
      };

      if (editingId) {
        const { error } = await supabase
          .from('homework')
          .update(homeworkData)
          .eq('id', editingId);

        if (error) throw error;

        void triggerPushNotification({
          title: `New Homework: ${homeworkData.subject}`,
          body: homeworkData.title,
          targetRole: 'student',
          targetClass: homeworkData.assigned_to_class || null,
          studentIds: homeworkData.assigned_to_students,
          data: { type: 'homework' },
        });

        toast({
          title: "Success",
          description: "Homework assignment updated successfully!",
        });
      } else {
        const { error } = await supabase
          .from('homework')
          .insert([homeworkData]);

        if (error) throw error;

        void triggerPushNotification({
          title: `New Homework: ${homeworkData.subject}`,
          body: homeworkData.title,
          targetRole: 'student',
          targetClass: homeworkData.assigned_to_class || null,
          studentIds: homeworkData.assigned_to_students,
          data: { type: 'homework' },
        });

        toast({
          title: "Success",
          description: "Homework assignment created successfully!",
        });
      }

      // Reset form
      setFormData({
        title: '',
        subject: '',
        description: '',
        google_drive_link: '',
        assigned_to_class: '',
        assigned_to_students: [],
        assignment_type: 'class'
      });
      setEditingId(null);
      fetchHomework();
    } catch (error) {
      console.error('Error saving homework:', error);
      toast({
        title: "Error",
        description: "Failed to save homework assignment. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (homework: HomeworkItem) => {
    setFormData({
      title: homework.title,
      subject: homework.subject,
      description: homework.description || '',
      google_drive_link: homework.google_drive_link,
      assigned_to_class: homework.assigned_to_class,
      assigned_to_students: homework.assigned_to_students || [],
      assignment_type: homework.assigned_to_students && homework.assigned_to_students.length > 0 ? 'individual' : 'class'
    });
    setEditingId(homework.id);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this homework assignment?')) return;

    try {
      const { error } = await supabase
        .from('homework')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Homework assignment deleted successfully!",
      });
      fetchHomework();
    } catch (error) {
      console.error('Error deleting homework:', error);
      toast({
        title: "Error",
        description: "Failed to delete homework assignment",
        variant: "destructive",
      });
    }
  };

  const getStudentNames = (studentIds: string[]) => {
    return studentIds.map(id => {
      const student = students.find(s => s.id === id);
      return student ? student.full_name : 'Unknown';
    }).join(', ');
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-2 sm:px-4 lg:px-6 py-4 sm:py-6">
      <Tabs defaultValue="create" className="w-full">
        <TabsList className="grid w-full grid-cols-2 h-auto">
          <TabsTrigger value="create" className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2 p-2 sm:p-3 text-xs sm:text-sm">
            <Plus className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="text-center">{editingId ? 'Edit Assignment' : 'Create Assignment'}</span>
          </TabsTrigger>
          <TabsTrigger value="manage" className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2 p-2 sm:p-3 text-xs sm:text-sm">
            <BookOpen className="h-3 w-3 sm:h-4 sm:w-4" />
            <span className="text-center">Manage Assignments</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="create" className="mt-4 sm:mt-6">
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-lg sm:text-xl">
                {editingId ? 'Edit Homework Assignment' : 'Create New Homework Assignment'}
              </CardTitle>
              <CardDescription className="text-sm">
                {editingId ? 'Update the homework assignment details' : 'Add a new homework assignment for students'}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="title" className="text-sm font-medium">Assignment Title *</Label>
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder="Enter assignment title"
                      required
                      className="text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="subject" className="text-sm font-medium">Subject *</Label>
                    <Input
                      id="subject"
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      placeholder="Enter subject name"
                      required
                      className="text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description" className="text-sm font-medium">Description</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Enter assignment description (optional)"
                    rows={3}
                    className="text-sm resize-none"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="google_drive_link" className="text-sm font-medium">Google Drive Link *</Label>
                  <Input
                    id="google_drive_link"
                    value={formData.google_drive_link}
                    onChange={(e) => setFormData({ ...formData, google_drive_link: e.target.value })}
                    placeholder="https://drive.google.com/..."
                    required
                    className="text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium">Assignment Type *</Label>
                  <Select
                    value={formData.assignment_type}
                    onValueChange={(value: 'class' | 'individual') => {
                      setFormData({
                        ...formData,
                        assignment_type: value,
                        assigned_to_class: '',
                        assigned_to_students: []
                      });
                    }}
                  >
                    <SelectTrigger className="text-sm">
                      <SelectValue placeholder="Select assignment type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="class">Assign to Entire Class</SelectItem>
                      <SelectItem value="individual">Assign to Specific Students</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {formData.assignment_type === 'class' && (
                  <div className="space-y-2">
                    <Label htmlFor="class" className="text-sm font-medium">Select Class *</Label>
                    <Select
                      value={formData.assigned_to_class}
                      onValueChange={(value) => setFormData({ ...formData, assigned_to_class: value })}
                    >
                      <SelectTrigger className="text-sm">
                        <SelectValue placeholder="Select a class" />
                      </SelectTrigger>
                      <SelectContent>
                        {classes.map((className) => (
                          <SelectItem key={className} value={className}>
                            {className}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {formData.assignment_type === 'individual' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="class" className="text-sm font-medium">Select Class First *</Label>
                      <Select
                        value={formData.assigned_to_class}
                        onValueChange={(value) => setFormData({ ...formData, assigned_to_class: value, assigned_to_students: [] })}
                      >
                        <SelectTrigger className="text-sm">
                          <SelectValue placeholder="Select a class to filter students" />
                        </SelectTrigger>
                        <SelectContent>
                          {classes.map((className) => (
                            <SelectItem key={className} value={className}>
                              {className}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {formData.assigned_to_class && (
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">Select Students *</Label>
                        <div className="max-h-40 overflow-y-auto border border-outline-variant rounded-xl p-3 space-y-2 bg-surface-container-low">
                          {filteredStudents.map((student) => (
                            <div key={student.id} className="flex items-center space-x-2">
                              <Checkbox
                                id={student.id}
                                checked={Array.isArray(formData.assigned_to_students) && formData.assigned_to_students.includes(student.id)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setFormData({
                                      ...formData,
                                      assigned_to_students: [...(Array.isArray(formData.assigned_to_students) ? formData.assigned_to_students : []), student.id]
                                    });
                                  } else {
                                    setFormData({
                                      ...formData,
                                      assigned_to_students: (Array.isArray(formData.assigned_to_students) ? formData.assigned_to_students : []).filter(id => id !== student.id)
                                    });
                                  }
                                }}
                              />
                              <Label htmlFor={student.id} className="text-sm flex-1 cursor-pointer text-on-surface">
                                {student.full_name}
                              </Label>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 pt-4">
                  <Button type="submit" disabled={isSubmitting} className="flex-1 h-10 sm:h-11">
                    {isSubmitting ? (editingId ? 'Updating...' : 'Creating...') : (editingId ? 'Update Assignment' : 'Create Assignment')}
                  </Button>
                  {editingId && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setEditingId(null);
                        setFormData({
                          title: '',
                          subject: '',
                          description: '',
                          google_drive_link: '',
                          assigned_to_class: '',
                          assigned_to_students: [],
                          assignment_type: 'class'
                        });
                      }}
                      className="flex-1 sm:flex-initial h-10 sm:h-11"
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="manage" className="mt-4 sm:mt-6">
          <Card>
            <CardHeader className="p-4 sm:p-6">
              <CardTitle className="text-lg sm:text-xl">Manage Homework Assignments</CardTitle>
              <CardDescription className="text-sm">View, edit, or delete existing homework assignments</CardDescription>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <div className="space-y-4">
                {homework.length === 0 ? (
                  <div className="text-center py-8 sm:py-12">
                    <BookOpen className="h-12 w-12 sm:h-16 sm:w-16 text-on-surface-variant/40 mx-auto mb-4" />
                    <p className="text-on-surface-variant text-lg">No homework assignments found</p>
                    <p className="text-on-surface-variant/75 text-sm mt-2">Create your first assignment using the form above</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {homework.map((item) => {
                      const isIndividual = Boolean(item.assigned_to_students?.length);
                      return (
                        <div
                          key={item.id}
                          className="flex flex-col gap-3 rounded-[20px] border border-outline-variant/70 bg-surface-container-low/60 p-2.5"
                        >
                          <div className="flex flex-col gap-3 rounded-[16px] border border-outline-variant bg-surface-container-lowest p-4 shadow-tactile">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h3 className="font-headline text-base font-bold leading-tight text-on-surface break-words">
                                  {item.title}
                                </h3>
                                <p className="mt-0.5 flex items-center gap-1.5 text-meta text-on-surface-variant">
                                  <BookOpen className="h-3 w-3 shrink-0" />
                                  {item.subject}
                                </p>
                              </div>
                              <StatusBadge
                                status={isIndividual ? 'individual' : 'class'}
                                tone={isIndividual ? 'info' : 'success'}
                                label={isIndividual ? 'Individual' : 'Whole class'}
                                className="shrink-0"
                              />
                            </div>

                            {item.description && (
                              <p className="text-meta leading-relaxed text-on-surface-variant break-words line-clamp-2">
                                {item.description}
                              </p>
                            )}

                            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-dashed border-outline-variant pt-2.5 text-meta">
                              <div className="min-w-0">
                                <dt className="text-label uppercase tracking-wider text-on-surface-variant">Assigned to</dt>
                                <dd className="flex items-center gap-1 truncate text-on-surface">
                                  {isIndividual ? <Users className="h-3 w-3 shrink-0" /> : <GraduationCap className="h-3 w-3 shrink-0" />}
                                  <span className="truncate">
                                    {item.assigned_to_class || getStudentNames(item.assigned_to_students || [])}
                                  </span>
                                </dd>
                              </div>
                              <div className="min-w-0">
                                <dt className="text-label uppercase tracking-wider text-on-surface-variant">Created</dt>
                                <dd className="truncate font-numeric text-on-surface">
                                  {new Date(item.created_at).toLocaleDateString('en-IN')}
                                </dd>
                              </div>
                            </dl>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Button
                              size="sm"
                              onClick={() => window.open(item.google_drive_link, '_blank')}
                              className="flex-1 gap-1.5 text-meta"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Open material
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleEdit(item)}
                              className="flex-1 gap-1.5 text-meta"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDelete(item.id)}
                              className="gap-1.5 text-meta text-destructive hover:bg-destructive-container/40"
                              aria-label={`Delete ${item.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminHomework;
