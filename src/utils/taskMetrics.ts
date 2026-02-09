import { Task } from '../types/models';

export const formatMinutes = (minutes: number) => {
  if (minutes < 0) {
    return `SLA breached by ${Math.abs(minutes)}m`;
  }
  if (minutes < 60) {
    return `SLA: ${minutes}m left`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `SLA: ${hours}h ${mins}m left`;
};

export const computeFocusScore = (task: Task) => {
  const priorityWeights: Record<Task['priority'], number> = { P1: 50, P2: 35, P3: 20, P4: 10 };
  const slaScore = task.slaMinutesRemaining <= 0 ? 40 : Math.max(0, 30 - task.slaMinutesRemaining / 10);
  const autonomyBoost = task.autonomyLevel * 5;
  return priorityWeights[task.priority] + slaScore + autonomyBoost;
};
