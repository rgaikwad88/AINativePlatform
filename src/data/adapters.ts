import { Task, Activity } from '../types/models';
import { TaskRecord } from '../types/taskRecord';

const statusDisplayMap: Record<TaskRecord['status'], string> = {
  new: 'New',
  in_progress: 'In Progress',
  waiting: 'Waiting',
  resolved: 'Resolved',
};

const msPerMinute = 60 * 1000;

const capSentence = (value: string) =>
  value
    .split(/[\s_-]+/g)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' ');

const shortDescriptionFrom = (description: string) => {
  const trimmed = description.trim();
  const sentenceBoundary = trimmed.indexOf('. ');
  if (sentenceBoundary === -1) {
    return trimmed;
  }
  return trimmed.slice(0, sentenceBoundary + 1);
};

const deriveAutonomyLevel = (record: TaskRecord): Task['autonomyLevel'] => {
  if (record.type === 'request') {
    return record.ai.detected && record.ai.confidence > 0.85 ? 4 : 3;
  }
  if (record.type === 'incident') {
    if (record.ai.detected && record.ai.confidence > 0.85) {
      return 3;
    }
    return record.ai.detected ? 2 : 1;
  }
  // change
  if (record.ai.detected && record.ai.confidence > 0.75) {
    return 2;
  }
  return 1;
};

const deriveQueueTags = (record: TaskRecord, now: Date): string[] => {
  const tags = new Set<string>();
  if (record.priority === 'P1' || record.priority === 'P2') {
    tags.add('AI Prioritized');
  }
  if (record.status === 'waiting') {
    tags.add('Follow-ups');
  }
  const lastUpdatedDelta = now.getTime() - new Date(record.timing.last_updated).getTime();
  if (lastUpdatedDelta > 48 * 60 * 60 * 1000) {
    tags.add('Follow-ups');
  }
  const isLowComplexityRequest =
    record.type === 'request' &&
    record.impact.affected_users <= 25 &&
    record.impact.services.length <= 1 &&
    record.ai.confidence >= 0.7;
  if (isLowComplexityRequest) {
    tags.add('Quick Wins');
  }
  if (record.cluster_id) {
    tags.add('Clustered');
  }
  return Array.from(tags);
};

const mapStatus = (status: TaskRecord['status']) => statusDisplayMap[status] ?? capSentence(status);

const actorTypeFor = (actor: string): Activity['actorType'] => {
  const normalized = actor.trim().toLowerCase();
  if (normalized === 'system') return 'SYSTEM';
  if (normalized === 'ai') return 'AI';
  return 'USER';
};

const actorNameFor = (actor: string, fallback: string): string => {
  const normalized = actor.trim();
  if (!normalized) return fallback;
  const lower = normalized.toLowerCase();
  if (lower === 'system') return 'System';
  if (lower === 'ai') return 'AI Assistant';
  if (lower === 'user') return fallback;
  return capSentence(normalized);
};

export const adaptTaskRecordToTask = (record: TaskRecord, now = new Date()): Task => {
  const dueAt = new Date(record.sla.due_at).getTime();
  const slaMinutesRemaining = Math.round((dueAt - now.getTime()) / msPerMinute);
  const autonomyLevel = deriveAutonomyLevel(record);
  const shortDescription = shortDescriptionFrom(record.description);
  const queueTags = deriveQueueTags(record, now);

  const longDescriptionParts = [
    record.description.trim(),
    `Impacted services: ${record.impact.services.join(', ') || 'n/a'}.`,
    `Affected users: ${record.impact.affected_users}.`,
    record.next_actions.length ? `Next actions: ${record.next_actions.join('; ')}.` : '',
    record.ai.explanation ? `AI insight: ${record.ai.explanation}` : '',
  ].filter(Boolean);

  return {
    id: record.id,
    title: record.title,
    shortDescription,
    longDescription: longDescriptionParts.join(' '),
    priority: record.priority,
    autonomyLevel,
    queue: record.assignment.group,
    queueTags,
    status: mapStatus(record.status),
    slaMinutesRemaining,
    slaPercentRemaining: record.sla.percent_remaining,
    slaBreached: record.sla.breached,
    createdAt: record.timing.created_at,
    updatedAt: record.timing.last_updated,
    assignee: record.assignment.assignee,
    type: record.type,
    impactedServices: record.impact.services,
    affectedUsers: record.impact.affected_users,
    aiContext: {
      confidence: record.ai.confidence,
      detected: record.ai.detected,
      explanation: record.ai.explanation,
    },
    nextActions: record.next_actions,
    clusterId: record.cluster_id,
  };
};

export const adaptActivityThread = (record: TaskRecord): Activity[] =>
  record.activity_thread.map((entry, index) => {
    const actorType = actorTypeFor(entry.actor);
    return {
      id: `ACT-${record.id}-${index + 1}`,
      taskId: record.id,
      actorType,
      actorName: actorNameFor(entry.actor, record.assignment.assignee),
      timestamp: entry.ts,
      message: entry.message,
    };
  });
