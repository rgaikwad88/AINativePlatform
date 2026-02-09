import { Task, SortMode } from '../types/models';

export interface QueueConfig {
  id: string;
  title: string;
  subtitle: string;
  description?: string;
  accentColor: string;
  defaultSort: SortMode;
  previewLimit?: number;
  filter: (task: Task, context: { now: Date }) => boolean;
}

const isResolved = (task: Task) => task.status.toLowerCase() === 'resolved';

const hoursSinceUpdate = (task: Task, now: Date) =>
  (now.getTime() - new Date(task.updatedAt).getTime()) / (1000 * 60 * 60);

const queueConfigs: QueueConfig[] = [
  {
    id: 'ai_prioritized',
    title: 'AI Prioritized Top Tasks',
    subtitle: 'Critical incidents tagged by AI focus scoring',
    accentColor: '#0f172a',
    defaultSort: 'focus',
    previewLimit: 4,
    filter: (task) =>
      (task.priority === 'P1' || task.priority === 'P2') && !isResolved(task) && task.status !== 'Resolved',
  },
  {
    id: 'quick_wins',
    title: 'Quick Wins',
    subtitle: 'Low complexity requests AI can auto-complete',
    accentColor: '#0f766e',
    defaultSort: 'focus',
    filter: (task) => {
      const status = task.status.toLowerCase();
      const aiConfidence = task.aiContext?.confidence ?? 0;
      return (
        task.type === 'request' &&
        (status === 'new' || status === 'in progress' || status === 'in_progress') &&
        (aiConfidence > 0.8 || task.autonomyLevel >= 3)
      );
    },
  },
  {
    id: 'follow_ups',
    title: 'Follow-ups & Pending Actions',
    subtitle: 'Waiting responses and stale updates',
    accentColor: '#b45309',
    defaultSort: 'priority',
    filter: (task, { now }) => {
      const status = task.status.toLowerCase();
      return status === 'waiting' || hoursSinceUpdate(task, now) > 48;
    },
  },
  {
    id: 'clustered',
    title: 'AI Clustered Tickets',
    subtitle: 'Tasks grouped by shared signals',
    accentColor: '#0ea5e9',
    defaultSort: 'focus',
    filter: (task) => Boolean(task.clusterId),
  },
  {
    id: 'risk_regression',
    title: 'Risk & Regression Detector',
    subtitle: 'SLA at risk or high blast radius',
    accentColor: '#be123c',
    defaultSort: 'priority',
    filter: (task) => {
      const slaPercent = task.slaPercentRemaining ?? 100;
      return slaPercent < 25 || task.slaBreached === true || task.affectedUsers > 200;
    },
  },
  {
    id: 'live_notifications',
    title: 'Live Notifications',
    subtitle: 'Recent AI detections and auto-actions',
    accentColor: '#7c3aed',
    defaultSort: 'focus',
    filter: (task, { now }) => {
      const aiDetected = task.aiContext?.detected;
      const hours = hoursSinceUpdate(task, now);
      return Boolean(aiDetected && hours < 12);
    },
  },
];

export const getQueueConfigById = (id: string | null | undefined) =>
  id ? queueConfigs.find((config) => config.id === id) : undefined;

export const allQueueConfigs = queueConfigs;
