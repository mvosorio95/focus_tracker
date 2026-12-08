export type PillarSlug = 'sales' | 'growth' | 'ops' | 'noise';

export type TaskCategory = 'sales' | 'study' | 'reading' | 'ops';

export type TaskStatus = 'pending' | 'in_progress' | 'completed';

export type ActivityType =
  | 'sales'
  | 'work'
  | 'reading'
  | 'video'
  | 'social_media'
  | 'rest'
  | 'other';

export type ProductivityRating = 'productive' | 'partial' | 'unproductive';

export type ConsumptionMode = 'active' | 'passive';

export interface Pillar {
  id: number;
  slug: PillarSlug;
  name: string;
  shortLabel: string;
  priorityRank: number;
  weight: number;
  color: string;
  isNegative: boolean;
}

export interface Subtask {
  id: number;
  taskId: number;
  stepOrder: number;
  description: string;
  suggestedMinutes: number;
  isCompleted: boolean;
}

export interface Task {
  id: number;
  pillarId: number;
  title: string;
  description: string | null;
  taskCategory: TaskCategory;
  urgencyLevel: number; // 4 Crítica, 3 Alta, 2 Media, 1 Baja
  estimatedMinutes: number;
  status: TaskStatus;
  dueDate: string | null;
  createdAt: string;
  subtasks: Subtask[];
}

export interface ActivityLog {
  id: number;
  taskId: number | null;
  pillarId: number;
  title: string;
  activityType: ActivityType;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  productivityRating: ProductivityRating;
  consumptionMode: ConsumptionMode;
  outcomeNote: string | null;
  createdAt: string;
}

export interface TimeBoxedStep {
  stepOrder: number;
  startMinute: number;
  endMinute: number;
  durationMinutes: number;
  description: string;
  subtaskId?: number;
  isCompleted?: boolean;
}

export interface PrescriptiveRecommendation {
  task: Task;
  pillar: Pillar;
  availableMinutes: number;
  isPartialSprint: boolean;
  rationale: string;
  steps: TimeBoxedStep[];
}

export interface DriftAlert {
  level: 'none' | 'warning' | 'critical';
  noiseMinutesToday: number;
  falseProductivityMinutesToday: number;
  message: string;
}

export interface VitalAlignmentMetrics {
  alignmentScore: number; // 0 - 100
  totalMinutesToday: number;
  salesMinutesToday: number;
  growthMinutesToday: number;
  opsMinutesToday: number;
  noiseMinutesToday: number;
  productiveMinutesToday: number;
  falseProductivityMinutesToday: number;
  driftAlert: DriftAlert;
}
