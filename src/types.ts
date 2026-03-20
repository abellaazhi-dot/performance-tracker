export interface GradeRecord {
  studentId: string;
  courseId: string;
  sectionId: string;
  assignmentId: string;
  score: number;
  grade: string;
  passingScore?: number;
}

export interface CurriculumMapping {
  assignmentId: string;
  courseId: string;
  ploMappings: Record<string, string>; // ploId -> label (e.g., "1")
  passingGrade: number;
}

export interface PLO {
  id: string;
  name: string;
  label?: string;
  ctId: string;
}

export interface CT {
  id: string;
  name: string;
  label?: string;
}

export interface SummaryStats {
  totalStudents: number;
  overallPassRate: number;
  passCount: number;
  failCount: number;
  averageScore: number;
}

export interface AssignmentStats {
  assignmentId: string;
  passRate: number;
  averageScore: number;
  totalStudents: number;
}

export interface CourseStats {
  courseId: string;
  passRate: number;
  averageScore: number;
}
