export type SortMode = 'focus' | 'priority';

export interface Task {
  id: string;
  title: string;
  shortDescription: string;
  longDescription: string;
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  autonomyLevel: 0 | 1 | 2 | 3 | 4;
  queue: string;
  queueTags?: string[];
  status: string;
  slaMinutesRemaining: number;
  slaPercentRemaining?: number;
  slaBreached?: boolean;
  createdAt: string;
  updatedAt: string;
  assignee: string;
  type: 'incident' | 'change' | 'request';
  impactedServices: string[];
  affectedUsers: number;
  aiContext?: {
    confidence: number;
    detected: boolean;
    explanation: string;
  };
  nextActions: string[];
  clusterId: string | null;
}

export interface Activity {
  id: string;
  taskId: string;
  actorType: 'USER' | 'SYSTEM' | 'AI';
  actorName: string;
  timestamp: string;
  message: string;
}
