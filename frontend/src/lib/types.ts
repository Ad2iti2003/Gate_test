export type QuestionType = 'MCQ' | 'MSQ' | 'NAT';
export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type SourceType = 'PYQ' | 'AI_GENERATED' | 'ISRO' | 'PSU' | 'RAILWAY';
export type ExamMode = 'GATE' | 'PSU' | 'ISRO' | 'RAILWAY' | 'COMBINED';
export type ValidationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type PaletteStatus =
  | 'NOT_VISITED'
  | 'NOT_ANSWERED'
  | 'ANSWERED'
  | 'MARKED'
  | 'ANSWERED_MARKED';

export interface Question {
  questionId: string;
  paper: string;
  examYear: number;
  subject: string;
  topic: string;
  subtopic?: string;
  concept?: string;
  section?: 'GA' | 'CORE';
  questionType: QuestionType;
  marks: number;
  negativeMarks: number;
  source: SourceType;
  examMode: ExamMode;
  difficulty: Difficulty;
  cognitiveSkill?: string;
  question: string;
  options: string[];
  correctAnswer?: string | string[] | number;
  natTolerance?: number | null;
  solution?: string;
  syllabusVersion: string;
  validationStatus: ValidationStatus;
  attribution?: string;
  originalYear?: number;
  originalPaperSet?: string;
  originalQuestionNo?: number;
  verification?: {
    verified: boolean;
    engine: string;
    computedAnswer?: string | number | string[];
    tolerance?: number;
    notes?: string;
  } | null;
  similarity?: {
    maxSimilarity: number;
    isOriginal: boolean;
    closestQuestionId?: string;
    flaggedReason?: string;
  } | null;
  validationChecklist?: Array<{ check: string; passed: boolean; detail: string }>;
}

export interface SyllabusSection {
  code: string;
  subject: string;
  weightageMarks: number;
  pyqTarget: number;
  aiTarget: number;
  totalTarget: number;
  topics: string[];
}

export interface SyllabusDoc {
  syllabusVersion: string;
  paper: string;
  year: number;
  isDefault: boolean;
  status: string;
  organizingInstitute: string;
  officialUrl: string;
  revisionNote: string;
  diffSummary?: Array<{ section: string; changeType: string; detail: string }>;
  sections: SyllabusSection[];
}

export interface MockTest {
  testId: string;
  title: string;
  paper: string;
  syllabusVersion: string;
  mode: ExamMode;
  blueprintType: string;
  durationMinutes: number;
  totalQuestions: number;
  totalMarks: number;
  pyqRatio: number;
  aiRatio: number;
  composition?: { pyqCount: number; aiCount: number; externalCount: number };
  questionIds: string[];
  createdAt?: string;
}

export interface UserProfile {
  userId: string;
  name: string;
  email: string;
  role: 'STUDENT' | 'ADMIN';
  targetPaper: 'DA' | 'CS';
  syllabusVersion: string;
  dailyGoal: number;
  weeklyGoal: number;
  streakDays: number;
  longestStreak: number;
  avatarInitials?: string;
  city?: string;
}

export interface ExamResponse {
  answer: string | string[] | null;
  status: PaletteStatus;
  timeSpentSec: number;
  markedForReview?: boolean;
}

export interface AttemptDoc {
  attemptId: string;
  testId: string;
  title: string;
  paper: string;
  mode: ExamMode;
  testCategory?: string;
  blueprintType?: string;
  syllabusVersion: string;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED';
  startedAt: string;
  submittedAt: string | null;
  remainingSeconds: number;
  durationMinutes: number;
  activeQuestionId: string;
  questionIds: string[];
  responses: Record<string, ExamResponse>;
}

export interface ResultDoc {
  resultId: string;
  attemptId: string;
  testId: string;
  title: string;
  paper: string;
  mode: string;
  testCategory?: string;
  syllabusVersion: string;
  submittedAt: string;
  score: number;
  maxScore: number;
  percentage: number;
  accuracy: number;
  attempted: number;
  correct: number;
  incorrect: number;
  unattempted: number;
  positiveMarks: number;
  negativeMarksDeducted: number;
  totalTimeSpentSec: number;
  breakdownByType: Record<string, { total: number; attempted: number; correct: number; incorrect: number; marks: number }>;
  breakdownBySource: Record<string, { total: number; correct: number; marks: number }>;
  breakdownBySubject: Array<{ subject: string; total: number; correct: number; incorrect: number; unattempted: number; score: number; maxScore: number; percentage: number }>;
  aiReport: {
    summary: string;
    strongestSubject: string;
    weakestSubject: string;
    mcqAccuracy: number;
    msqAccuracy: number;
    natAccuracy: number;
    negativeLoss: number;
    readinessScore: number;
    insights: string[];
    recommendedTopics: string[];
  };
}
