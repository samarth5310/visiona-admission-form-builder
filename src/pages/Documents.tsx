import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Upload, FolderOpen } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { prepareDocumentFile, MAX_DOCUMENT_IMAGE_BYTES } from "@/utils/imageCompression";
import { uploadDocumentToStorage } from "@/utils/r2Storage";

const Documents = () => {
  const { toast } = useToast();

  const [documents, setDocuments] = useState({
    previousMarksheet: null as File | null,
    aadhaarCard: null as File | null,
    incomeCertificate: null as File | null,
    casteCertificate: null as File | null,
    otherDocuments: [] as File[]
  });
  const [selectedStudent, setSelectedStudent] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  const { data: students = [], isLoading: loadingStudents } = useQuery({
    queryKey: ['documents-students-list'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('applications')
        .select('id, full_name')
        .order('full_name');
      if (error) throw error;
      return data || [];
    },
  });

  const handleFileUpload = async (docType: string, rawFile: File) => {
    try {
      const { file, compressed } = await prepareDocumentFile(rawFile, MAX_DOCUMENT_IMAGE_BYTES);
      if (docType === 'other') {
        setDocuments(prev => ({
          ...prev,
          otherDocuments: [...prev.otherDocuments, file]
        }));
      } else {
        setDocuments(prev => ({
          ...prev,
          [docType]: file
        }));
      }
      if (compressed) {
        toast({
          title: "Image Optimized",
          description: `Compressed ${rawFile.name} to ${Math.round(file.size / 1024)}KB for fast upload.`,
        });
      }
    } catch (err) {
      toast({
        title: "File Rejected",
        description: err instanceof Error ? err.message : "Could not process document.",
        variant: "destructive",
      });
    }
  };

  const removeOtherDocument = (index: number) => {
    setDocuments(prev => ({
      ...prev,
      otherDocuments: prev.otherDocuments.filter((_, i) => i !== index)
    }));
  };

  const uploadDocuments = async () => {
    if (!selectedStudent) {
      toast({
        title: "Error",
        description: "Please select a student first.",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);
    try {
      let uploadedCount = 0;

      const documentTypes = [
        { file: documents.previousMarksheet, type: 'previous_marksheet' },
        { file: documents.aadhaarCard, type: 'aadhaar_card' },
        { file: documents.incomeCertificate, type: 'income_certificate' },
        { file: documents.casteCertificate, type: 'caste_certificate' }
      ];

      for (const doc of documentTypes) {
        if (doc.file) {
          const fileName = `${selectedStudent}/${doc.type}_${Date.now()}_${doc.file.name}`;
          const uploadResult = await uploadDocumentToStorage(
            fileName,
            doc.file,
            doc.file.type || 'image/jpeg'
          );

          const { error: docError } = await supabase
            .from('application_documents')
            .insert({
              application_id: selectedStudent,
              document_type: doc.type,
              file_name: doc.file.name,
              file_path: uploadResult.filePath
            });

          if (docError) throw docError;
          uploadedCount++;
        }
      }

      for (const file of documents.otherDocuments) {
        const fileName = `${selectedStudent}/other_document_${Date.now()}_${file.name}`;
        const uploadResult = await uploadDocumentToStorage(
          fileName,
          file,
          file.type || 'image/jpeg'
        );

        const { error: docError } = await supabase
          .from('application_documents')
          .insert({
            application_id: selectedStudent,
            document_type: 'other_document',
            file_name: file.name,
            file_path: uploadResult.filePath
          });

        if (docError) throw docError;
        uploadedCount++;
      }

      toast({
        title: "Success!",
        description: `${uploadedCount} documents uploaded successfully!`,
      });

      setDocuments({
        previousMarksheet: null,
        aadhaarCard: null,
        incomeCertificate: null,
        casteCertificate: null,
        otherDocuments: []
      });

    } catch (error) {
      console.error('Upload error:', error);
      toast({
        title: "Error",
        description: "Failed to upload documents. Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  // Students loaded via React Query above

  return (
    <div className="space-y-5 animate-in">
      <div className="flex items-center gap-4 rounded-[12px] px-5 py-4 border border-outline-variant bg-surface-container-lowest dark:bg-surface-container shadow-tactile">
        <div className="p-3 rounded-[10px] bg-tertiary-container/15 text-tertiary">
          <FolderOpen className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">Document Management</h1>
          <p className="text-sm text-on-surface-variant">Upload and manage student documents</p>
        </div>
      </div>

      <div className="rounded-[12px] border border-outline-variant bg-surface-container-lowest dark:bg-surface-container shadow-tactile overflow-hidden">
        <div className="p-6 space-y-6">
          {/* Student Selection */}
          <div className="p-4 rounded-xl border border-outline-variant bg-surface-container-low">
            <h3 className="text-lg font-semibold mb-3 text-on-surface">Select Student</h3>
            <Select value={selectedStudent} onValueChange={setSelectedStudent}>
              <SelectTrigger>
                <SelectValue placeholder={loadingStudents ? "Loading students..." : "Choose a student"} />
              </SelectTrigger>
              <SelectContent>
                {loadingStudents ? (
                  <SelectItem value="loading" disabled>Loading students...</SelectItem>
                ) : students.length === 0 ? (
                  <SelectItem value="no-students" disabled>No students found</SelectItem>
                ) : (
                  students.map((student) => (
                    <SelectItem key={student.id} value={student.id}>
                      {student.full_name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            {selectedStudent && (
              <p className="text-sm text-emerald-600 dark:text-emerald-400 mt-2">
                ✓ Selected: {students.find(s => s.id === selectedStudent)?.full_name}
              </p>
            )}
          </div>

          {/* Document Upload Sections */}
              <div className="p-4 rounded-xl border border-outline-variant bg-surface-container-low">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-4">
                  <h3 className="text-lg font-semibold text-on-surface">Upload Documents</h3>
                  <span className="text-xs text-on-surface-variant">Large photos are auto-compressed</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Previous Marksheet */}
                  <div>
                    <label className="block text-sm font-medium mb-2 text-on-surface">Previous Marksheet</label>
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          void handleFileUpload('previousMarksheet', e.target.files[0]);
                        }
                      }}
                      disabled={!selectedStudent}
                    />
                    {documents.previousMarksheet && (
                      <p className="text-sm text-emerald-600 dark:text-emerald-400 mt-1">✓ {documents.previousMarksheet.name}</p>
                    )}
                  </div>

                  {/* Aadhaar Card */}
                  <div>
                    <label className="block text-sm font-medium mb-2 text-on-surface">Aadhaar Card</label>
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          void handleFileUpload('aadhaarCard', e.target.files[0]);
                        }
                      }}
                      disabled={!selectedStudent}
                    />
                    {documents.aadhaarCard && (
                      <p className="text-sm text-emerald-600 dark:text-emerald-400 mt-1">✓ {documents.aadhaarCard.name}</p>
                    )}
                  </div>

                  {/* Income Certificate */}
                  <div>
                    <label className="block text-sm font-medium mb-2 text-on-surface">Income Certificate</label>
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          void handleFileUpload('incomeCertificate', e.target.files[0]);
                        }
                      }}
                      disabled={!selectedStudent}
                    />
                    {documents.incomeCertificate && (
                      <p className="text-sm text-emerald-600 dark:text-emerald-400 mt-1">✓ {documents.incomeCertificate.name}</p>
                    )}
                  </div>

                  {/* Caste Certificate */}
                  <div>
                    <label className="block text-sm font-medium mb-2 text-on-surface">Caste Certificate</label>
                    <Input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          void handleFileUpload('casteCertificate', e.target.files[0]);
                        }
                      }}
                      disabled={!selectedStudent}
                    />
                    {documents.casteCertificate && (
                      <p className="text-sm text-emerald-600 dark:text-emerald-400 mt-1">✓ {documents.casteCertificate.name}</p>
                    )}
                  </div>
                </div>

                {/* Other Documents */}
                <div className="mt-6">
                  <label className="block text-sm font-medium mb-2 text-on-surface">Other Documents</label>
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        void handleFileUpload('other', e.target.files[0]);
                        e.target.value = ''; // Reset input to allow same file again
                      }
                    }}
                    disabled={!selectedStudent}
                  />
                  {!selectedStudent && (
                    <p className="text-sm mt-1 text-on-surface-variant">Please select a student first</p>
                  )}
                  {documents.otherDocuments.length > 0 && (
                    <div className="mt-3 space-y-2">
                      <p className="text-sm font-medium text-on-surface">Other Documents Added:</p>
                      {documents.otherDocuments.map((file, index) => (
                        <div key={index} className="flex items-center justify-between p-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest dark:bg-surface-container">
                          <span className="text-sm text-on-surface-variant truncate">{file.name}</span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => removeOtherDocument(index)}
                            className="text-destructive hover:bg-destructive-container hover:text-destructive-on-container border-destructive/30"
                          >
                            Remove
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6">
                  <Button
                    onClick={uploadDocuments}
                    disabled={uploading || !selectedStudent}
                    className="w-full sm:w-auto"
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    {uploading ? "Uploading..." : "Upload Documents"}
                  </Button>
                  {!selectedStudent && (
                    <p className="text-sm mt-2 text-on-surface-variant">Please select a student to enable document upload</p>
                  )}
                </div>
              </div>
        </div>
      </div>
    </div>
  );
};

export default Documents;
