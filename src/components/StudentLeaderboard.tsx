import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trophy, Crown, Medal, Award, RefreshCw, Star } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { safeStorage } from '@/utils/safeStorage';
import BrandLoader from './BrandLoader';

interface StudentRanking {
  id: string;
  full_name: string;
  class: string;
  total_score: number;
  rank: number;
  is_current_student: boolean;
}

const StudentLeaderboard = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const studentDataStr = safeStorage.getItem('visiona_student_data');
  const studentData = studentDataStr ? JSON.parse(studentDataStr) : {};

  const { data: rankings = [], isLoading: loading, refetch } = useQuery({
    queryKey: ['student-leaderboard', studentData?.id],
    queryFn: async (): Promise<StudentRanking[]> => {
      let sortedStudents: StudentRanking[] = [];

      const { data: rpcData, error: rpcError } = await supabase.rpc('get_student_leaderboard');

      if (!rpcError && rpcData) {
        sortedStudents = rpcData
          .map((row) => ({
            id: row.id,
            full_name: row.full_name,
            class: row.class,
            total_score: Number(row.total_score || 0),
            rank: 0,
            is_current_student: row.id === studentData.id,
          }))
          .sort((a, b) => b.total_score - a.total_score);
      } else {
        const { data: marksData, error: marksError } = await supabase
          .from('student_marks')
          .select(`
            student_id,
            marks_obtained,
            applications (
              id,
              full_name,
              class
            )
          `);

        if (marksError) {
          toast({
            title: "Error",
            description: "Failed to fetch leaderboard data",
            variant: "destructive",
          });
          throw marksError;
        }

        const studentScores: { [key: string]: { student: any; total_score: number } } = {};

        marksData?.forEach((mark) => {
          const studentId = mark.student_id;
          const student = mark.applications;
          if (!student) return;

          if (!studentScores[studentId]) {
            studentScores[studentId] = { student, total_score: 0 };
          }

          studentScores[studentId].total_score += mark.marks_obtained;
        });

        sortedStudents = Object.entries(studentScores)
          .map(([id, data]) => ({
            id,
            full_name: data.student.full_name,
            class: data.student.class,
            total_score: data.total_score,
            rank: 0,
            is_current_student: id === studentData.id,
          }))
          .sort((a, b) => b.total_score - a.total_score);
      }

      sortedStudents.forEach((student, index) => {
        student.rank = index + 1;
      });

      const currentStudent = sortedStudents.find((s) => s.is_current_student);
      const displayRankings = sortedStudents.slice(0, 10);

      if (currentStudent && currentStudent.rank > 10) {
        displayRankings[9] = currentStudent;
      }

      return displayRankings;
    },
  });

  const currentStudentRank = rankings.find((s) => s.is_current_student) || null;

  const fetchLeaderboard = () => {
    void queryClient.invalidateQueries({ queryKey: ['student-leaderboard'] });
    void refetch();
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown className="h-5 w-5 text-amber-500" />;
      case 2:
        return <Medal className="h-5 w-5 text-on-surface-variant" />;
      case 3:
        return <Award className="h-5 w-5 text-amber-600" />;
      default:
        return <Star className="h-5 w-5 text-primary" />;
    }
  };

  const getRankBadgeColor = (rank: number, isCurrentStudent: boolean) => {
    if (isCurrentStudent) {
      return 'bg-primary text-primary-foreground';
    }

    switch (rank) {
      case 1:
        return 'bg-secondary text-secondary-foreground';
      case 2:
        return 'bg-surface-container-highest text-on-surface';
      case 3:
        return 'bg-warning-container text-warning-on-container';
      default:
        return 'bg-primary-container/15 text-primary';
    }
  };

  const getDisplayName = (student: StudentRanking) => {
    if (student.rank === 1 || student.is_current_student) {
      return student.full_name;
    }
    return 'Student ' + student.id.slice(0, 4);
  };

  if (loading) {
    return <BrandLoader size="sm" className="py-12" />;
  }

  if (rankings.length === 0) {
    return (
      <Card className="border-dashed bg-surface-container-low">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <div className="p-4 rounded-full bg-primary-container/15 text-primary mb-4">
            <Trophy className="h-7 w-7" />
          </div>
          <h3 className="font-headline text-xl font-bold text-on-surface">No rankings yet</h3>
          <p className="text-sm text-on-surface-variant text-center max-w-sm mt-2">
            Leaderboard will update once test marks are uploaded.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b border-outline-variant bg-surface-container-low pb-4">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-secondary" />
              Top Performers
            </CardTitle>
            <CardDescription>Based on total academic score</CardDescription>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={fetchLeaderboard}
            disabled={loading}
            aria-label="Refresh leaderboard"
            className="h-8 w-8 rounded-full"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="divide-y divide-outline-variant">
          {rankings.map((student) => (
            <div
              key={student.id}
              className={`flex items-center justify-between p-4 transition-colors ${
                student.is_current_student
                  ? 'bg-primary-container/10'
                  : 'hover:bg-surface-container-low'
              }`}
            >
              <div className="flex items-center gap-4">
                <div className="flex items-center justify-center w-8 h-8">
                  {getRankIcon(student.rank)}
                </div>

                <div>
                  <div className="flex items-center gap-2">
                    <p className={`font-bold text-sm ${student.is_current_student ? 'text-primary' : 'text-on-surface'}`}>
                      {getDisplayName(student)}
                    </p>
                    {student.is_current_student && (
                      <span className="bg-primary-container/20 text-primary text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                        You
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-on-surface-variant">Class {student.class}</p>
                </div>
              </div>

              <div className="text-right">
                <div className={`font-numeric inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-xs font-bold ${getRankBadgeColor(student.rank, student.is_current_student)}`}>
                  #{student.rank}
                </div>
                <p className="font-numeric text-xs font-medium text-on-surface-variant mt-1">
                  {student.total_score} pts
                </p>
              </div>
            </div>
          ))}
        </div>

        {currentStudentRank && (
          <div className="p-4 bg-surface-container-low border-t border-outline-variant">
            <div className="flex items-center justify-between text-sm">
              <span className="text-on-surface-variant">Your position</span>
              <span className="font-numeric font-bold text-primary">
                Top {Math.ceil((currentStudentRank.rank / rankings.length) * 100)}%
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default StudentLeaderboard;