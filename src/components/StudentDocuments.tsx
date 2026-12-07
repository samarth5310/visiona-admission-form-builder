import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FolderOpen, ExternalLink, Download, FileText, Image as ImageIcon, ShieldCheck, AlertCircle } from 'lucide-react';
import { fetchStudentVaultDocuments, StudentVaultDocument } from '@/utils/r2Storage';
import { saveRemoteFile } from '@/utils/mobileDownload';
import BrandLoader from './BrandLoader';

interface StudentDocumentsProps {
  studentData: {
    id: string;
    full_name?: string;
    contact_number?: string;
  };
}

const DOC_LABELS: Record<string, string> = {
  student_photo: 'Student Photo',
  previous_marksheet: 'Previous Marksheet',
  aadhaar_card: 'Aadhaar Card',
  income_certificate: 'Income Certificate',
  caste_certificate: 'Caste Certificate',
  other_document: 'Other Document',
};

const formatDocLabel = (type: string): string =>
  DOC_LABELS[type] ||
  type
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

const StudentDocuments = ({ studentData }: StudentDocumentsProps) => {
  const {
    data: docs = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['student-vault-documents', studentData?.id],
    enabled: Boolean(studentData?.id && studentData?.contact_number),
    queryFn: (): Promise<StudentVaultDocument[]> =>
      fetchStudentVaultDocuments(studentData.id, studentData.contact_number || ''),
  });

  if (isLoading) {
    return <BrandLoader size="sm" label="Loading your documents…" className="py-12" />;
  }

  return (
    <div className="space-y-5 animate-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-display-md text-on-surface">Document Vault</h2>
          <p className="text-sm text-on-surface-variant">
            View and download your submitted photos and admission certificates
          </p>
        </div>
        <Badge variant="outline" className="w-fit gap-1.5 font-normal">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" />
          Verified Access
        </Badge>
      </div>

      {error ? (
        <Card className="border-dashed bg-surface-container-low">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="p-3 rounded-full bg-destructive-container text-destructive-on-container mb-3">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h3 className="font-headline text-lg font-bold text-on-surface">
              Could not load documents
            </h3>
            <p className="text-xs sm:text-sm text-on-surface-variant mt-1 max-w-md">
              {error instanceof Error
                ? error.message
                : 'Ensure the latest r2-storage Edge Function is deployed.'}
            </p>
          </CardContent>
        </Card>
      ) : docs.length === 0 ? (
        <Card className="border-dashed bg-surface-container-low">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="p-4 rounded-full bg-primary-container/15 text-primary mb-3">
              <FolderOpen className="h-7 w-7" />
            </div>
            <h3 className="font-headline text-xl font-bold text-on-surface">
              No documents uploaded yet
            </h3>
            <p className="text-sm text-on-surface-variant max-w-sm mt-1">
              Documents uploaded during admission or by the Academy office will appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {docs.map((doc) => {
            const isImage =
              doc.document_type === 'student_photo' ||
              /\.(png|jpe?g|webp|gif)$/i.test(doc.file_name);

            return (
              <Card key={doc.id} className="overflow-hidden hover:border-primary transition-colors">
                <CardContent className="p-4 sm:p-5 flex items-start gap-4">
                  <div className="p-3 rounded-[10px] bg-primary-container/15 text-primary shrink-0">
                    {isImage ? <ImageIcon className="h-5 w-5" /> : <FileText className="h-5 w-5" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-sm sm:text-base text-on-surface truncate">
                        {formatDocLabel(doc.document_type)}
                      </h3>
                      <Badge variant="outline" className="text-[10px] uppercase">
                        {doc.provider}
                      </Badge>
                    </div>
                    <p className="text-xs text-on-surface-variant truncate mt-0.5">{doc.file_name}</p>
                    <p className="text-[11px] font-numeric text-on-surface-variant mt-1">
                      Uploaded {new Date(doc.created_at).toLocaleDateString('en-IN')}
                    </p>

                    {doc.url && (
                      <div className="flex flex-wrap items-center gap-2 mt-3">
                        <a href={doc.url} target="_blank" rel="noopener noreferrer">
                          <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5">
                            <ExternalLink className="h-3.5 w-3.5" />
                            View
                          </Button>
                        </a>
                        <Button
                          size="sm"
                          onClick={() => void saveRemoteFile(doc.url!, doc.file_name)}
                          className="h-8 text-xs gap-1.5"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default StudentDocuments;
