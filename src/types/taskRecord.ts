export interface TaskRecord {
  id: string;
  type: 'incident' | 'change' | 'request';
  title: string;
  description: string;
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  status: 'new' | 'in_progress' | 'waiting' | 'resolved';
  impact: {
    affected_users: number;
    services: string[];
  };
  sla: {
    percent_remaining: number;
    breached: boolean;
    due_at: string;
  };
  timing: {
    created_at: string;
    elapsed_minutes: number;
    last_updated: string;
  };
  assignment: {
    assignee: string;
    group: string;
  };
  ai: {
    confidence: number;
    detected: boolean;
    explanation: string;
  };
  cluster_id: string | null;
  next_actions: string[];
  activity_thread: Array<{
    ts: string;
    actor: string;
    type: string;
    message: string;
  }>;
}
