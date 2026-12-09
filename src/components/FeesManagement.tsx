import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Search, RefreshCw, Users, Download, BellRing, Calendar } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import FeeDetailsModal from './FeeDetailsModal';
import FeesDashboard from './FeesDashboard';
import InstallPWAButton from './InstallPWAButton';
import BrandLoader from './BrandLoader';
import FeeRemindersModal from './FeeRemindersModal';
import InstallmentPlansModal from './InstallmentPlansModal';
import { downloadCsv } from '@/utils/csvExport';
import { Pagination, PaginationContent, PaginationItem, PaginationPrevious, PaginationNext } from "@/components/ui/pagination";

interface StudentWithFees {
  id: string;
  full_name: string;
  class: string;
  contact_number: string;
  created_at: string;
  total_fees: number;
  paid_amount: number;
  pending_amount: number;
  payment_status: string;
  paid_date: string | null;
  fee_id?: string;
  fee_breakdown?: any;
}

const FeesManagement = () => {
  const [students, setStudents] = useState<StudentWithFees[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<StudentWithFees[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedStudent, setSelectedStudent] = useState<StudentWithFees | null>(null);
  const [showModal, setShowModal] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currentPage, setCurrentPage] = useState(1);
  const [showRemindersModal, setShowRemindersModal] = useState(false);
  const [showInstallmentsModal, setShowInstallmentsModal] = useState(false);
  const ITEMS_PER_PAGE = 6;

  const {
    data: fetchedStudents = [],
    isLoading: loading,
    refetch: refetchFeesStudents,
  } = useQuery({
    queryKey: ['fees-students'],
    queryFn: async (): Promise<StudentWithFees[]> => {
      const { data, error } = await supabase
        .from('applications')
        .select(`
          id,
          full_name,
          class,
          contact_number,
          created_at,
          student_fees (
            id,
            total_fees,
            paid_amount,
            pending_amount,
            payment_status,
            paid_date,
            fee_breakdown
          )
        `)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return (data || []).map((student) => {
        const studentFees = Array.isArray(student.student_fees)
          ? student.student_fees[0]
          : student.student_fees;

        const totalFees = Number(studentFees?.total_fees || 0);
        const paidAmount = Math.min(totalFees, Math.max(0, Number(studentFees?.paid_amount || 0)));
        const pendingAmount = Math.max(0, totalFees - paidAmount);
        const paymentStatus = totalFees <= 0
          ? 'not_set'
          : paidAmount >= totalFees
            ? 'paid'
            : paidAmount > 0
              ? 'partial'
              : 'pending';

        return {
          id: student.id,
          full_name: student.full_name,
          class: student.class || 'Not specified',
          contact_number: student.contact_number || 'Not provided',
          created_at: student.created_at,
          total_fees: totalFees,
          paid_amount: paidAmount,
          pending_amount: pendingAmount,
          payment_status: paymentStatus,
          paid_date: studentFees?.paid_date || null,
          fee_id: studentFees?.id,
          fee_breakdown: studentFees?.fee_breakdown || null,
        };
      });
    },
  });

  useEffect(() => {
    setStudents(fetchedStudents);
  }, [fetchedStudents]);

  const fetchStudents = async () => {
    try {
      await queryClient.invalidateQueries({ queryKey: ['fees-students'] });
      await queryClient.invalidateQueries({ queryKey: ['fees-dashboard'] });
      await refetchFeesStudents();
    } catch {
      toast({
        title: "Error",
        description: "Failed to fetch student data. Please try again.",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    let filtered = students.filter(student =>
      student.full_name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (statusFilter !== 'all') {
      filtered = filtered.filter(student => student.payment_status === statusFilter);
    }

    setFilteredStudents(filtered);
    setCurrentPage(1);
  }, [searchTerm, statusFilter, students]);

  const pageCount = Math.ceil(filteredStudents.length / ITEMS_PER_PAGE);
  const paginatedStudents = filteredStudents.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= pageCount) {
      setCurrentPage(page);
    }
  };

  const handleManageFees = (student: StudentWithFees) => {
    setSelectedStudent(student);
    setShowModal(true);
  };

  const handleModalClose = () => {
    setShowModal(false);
    setSelectedStudent(null);
  };

  const handleModalUpdate = () => {
    fetchStudents();
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      not_set: { label: 'Incomplete', variant: 'outline' as const },
      pending: { label: 'Due', variant: 'destructive' as const },
      partial: { label: 'Partial', variant: 'warning' as const },
      paid: { label: 'Cleared', variant: 'success' as const }
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.not_set;

    return (
      <Badge variant={config.variant} className="text-[10px] uppercase tracking-wider">
        {config.label}
      </Badge>
    );
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  if (loading) {
    return <BrandLoader size="sm" label="Loading student data…" />;
  }

  return (
    <div className="space-y-4 sm:space-y-6 overflow-x-hidden">
      {/* Dashboard */}
      <FeesDashboard />

      {/* Manage Student Fees Section */}
      <Card className="overflow-hidden">
        <CardHeader className="bg-surface-container-low border-b border-outline-variant p-5 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-3">
                <div className="p-2 bg-primary-container/15 text-primary rounded-[8px]">
                  <Users className="h-5 w-5" />
                </div>
                Student Fee Directory
              </CardTitle>
              <p className="text-sm text-on-surface-variant">Manage fee profiles for {students.length} active learners</p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:justify-end">
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant h-4 w-4" />
                <Input
                  placeholder="Search by name…"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 h-10"
                />
              </div>

              <div className="w-full sm:w-auto flex items-center gap-2.5">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="flex-1 sm:flex-none sm:w-40 h-10 rounded-[8px] border-outline-variant bg-surface-container-lowest dark:bg-surface-container-low">
                  <SelectValue placeholder="Status Filter" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All status</SelectItem>
                  <SelectItem value="not_set">Incomplete</SelectItem>
                  <SelectItem value="pending">Due</SelectItem>
                  <SelectItem value="partial">Partial</SelectItem>
                  <SelectItem value="paid">Cleared</SelectItem>
                </SelectContent>
              </Select>

              <Button
                onClick={() => setShowRemindersModal(true)}
                variant="outline"
                size="sm"
                className="h-10 gap-1.5 shrink-0 flex-1 sm:flex-none justify-center"
              >
                <BellRing className="h-4 w-4 text-primary" />
                <span>Reminders</span>
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-numeric">
                  {students.filter((s) => s.pending_amount > 0).length}
                </Badge>
              </Button>

              <Button
                onClick={() => setShowInstallmentsModal(true)}
                variant="outline"
                size="sm"
                className="h-10 gap-1.5 shrink-0 flex-1 sm:flex-none justify-center"
              >
                <Calendar className="h-4 w-4 text-primary" />
                <span>Installments</span>
              </Button>
              </div>

              <div className="w-full sm:w-auto flex items-center gap-2.5">
              <Button
                onClick={() =>
                  downloadCsv(
                    `visiona-fees-${new Date().toISOString().slice(0, 10)}`,
                    ['Student Name', 'Class', 'Contact', 'Total Fees', 'Paid Amount', 'Pending Balance', 'Status'],
                    filteredStudents.map((s) => [
                      s.full_name,
                      s.class,
                      s.contact_number,
                      s.total_fees,
                      s.paid_amount,
                      s.pending_amount,
                      s.payment_status,
                    ])
                  )
                }
                variant="outline"
                size="sm"
                className="h-10 gap-1.5 shrink-0 flex-1 sm:flex-none justify-center"
              >
                <Download className="h-4 w-4" />
                <span>Export CSV</span>
              </Button>

              <Button
                onClick={fetchStudents}
                variant="outline"
                size="icon"
                className="h-10 w-10 shrink-0"
                aria-label="Refresh student fees"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              </Button>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">

          {/* Students List */}
          {filteredStudents.length === 0 ? (
            <div className="text-center py-8 text-on-surface-variant text-sm">
              {students.length === 0 ? 'No students found' : 'No students match your search criteria'}
            </div>
          ) : (
            <>
              {/* Mobile Compact List View */}
              <div className="block sm:hidden space-y-2.5">
                {paginatedStudents.map((student) => (
                  <div
                    key={student.id}
                    className="flex items-center gap-3 p-3 bg-surface-container-low rounded-[10px] border border-outline-variant"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-bold text-sm text-on-surface truncate">
                          {student.full_name}
                        </h3>
                        {getStatusBadge(student.payment_status)}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-on-surface-variant font-numeric">
                        <span>Class {student.class}</span>
                        <span>•</span>
                        <span className="text-success font-bold">
                          {student.total_fees > 0 ? formatCurrency(student.paid_amount) : '₹0'} paid
                        </span>
                        {student.pending_amount > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-destructive font-bold">
                              {formatCurrency(student.pending_amount)} due
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => handleManageFees(student)}
                      className="h-10 px-3 text-xs flex-shrink-0"
                    >
                      Manage
                    </Button>
                  </div>
                ))}
              </div>

              {/* Desktop/Tablet Grid View */}
              <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {paginatedStudents.map((student) => {
                  const progress = student.total_fees > 0 ? (student.paid_amount / student.total_fees) * 100 : 0;
                  return (
                    <Card key={student.id} className="p-5 hover:border-primary transition-colors duration-100">
                      <div className="flex justify-between items-start gap-2 mb-5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-[10px] bg-primary-container/15 text-primary flex items-center justify-center font-bold text-base shrink-0">
                            {student.full_name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-bold text-on-surface truncate">{student.full_name}</h3>
                            <p className="text-xs text-on-surface-variant font-bold uppercase tracking-wider">{student.class}</p>
                          </div>
                        </div>
                        {getStatusBadge(student.payment_status)}
                      </div>

                      <div className="space-y-3 mb-5">
                        <div className="flex justify-between items-end">
                          <div>
                            <p className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Total payable</p>
                            <p className="font-numeric text-lg font-bold text-on-surface">
                              {student.total_fees > 0 ? formatCurrency(student.total_fees) : '₹0'}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Balance due</p>
                            <p className="font-numeric text-lg font-bold text-destructive">
                              {formatCurrency(student.pending_amount)}
                            </p>
                          </div>
                        </div>

                        <div className="relative h-2 bg-surface-container-highest rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full transition-all duration-300"
                            style={{ width: `${Math.min(progress, 100)}%` }}
                          />
                        </div>
                      </div>

                      <Button
                        variant="outline"
                        className="w-full"
                        onClick={() => handleManageFees(student)}
                      >
                        Manage fee profile
                      </Button>
                    </Card>
                  );
                })}
              </div>

              {pageCount > 1 && (
                <div className="mt-4 flex justify-center">
                  <Pagination>
                    <PaginationContent className="gap-1">
                      <PaginationItem>
                        <PaginationPrevious
                          href="#"
                          onClick={(e) => { e.preventDefault(); handlePageChange(currentPage - 1); }}
                          aria-disabled={currentPage === 1}
                          className={`h-10 text-xs ${currentPage === 1 ? 'pointer-events-none opacity-50' : ''}`}
                        />
                      </PaginationItem>
                      <PaginationItem>
                        <span className="px-2 py-1 text-xs font-medium">
                          {currentPage} / {pageCount}
                        </span>
                      </PaginationItem>
                      <PaginationItem>
                        <PaginationNext
                          href="#"
                          onClick={(e) => { e.preventDefault(); handlePageChange(currentPage + 1); }}
                          aria-disabled={currentPage === pageCount}
                          className={`h-10 text-xs ${currentPage === pageCount ? 'pointer-events-none opacity-50' : ''}`}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </>
          )}

          {/* Fee Details Modal */}
          <FeeDetailsModal
            student={selectedStudent}
            isOpen={showModal}
            onClose={handleModalClose}
            onUpdate={handleModalUpdate}
          />

          <FeeRemindersModal
            students={students}
            isOpen={showRemindersModal}
            onClose={() => setShowRemindersModal(false)}
          />

          <InstallmentPlansModal
            students={students}
            isOpen={showInstallmentsModal}
            onClose={() => setShowInstallmentsModal(false)}
          />

          <InstallPWAButton />
        </CardContent>
      </Card>
    </div>
  );
};

export default FeesManagement;