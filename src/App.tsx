import React, { useState } from 'react';
import rawTaskRecords from './data/taskRecords.json';
import { adaptActivityThread, adaptTaskRecordToTask } from './data/adapters';
import { Task, Activity } from './types/models';
import { TaskRecord } from './types/taskRecord';
import DashboardView, { SignalBanner } from './views/DashboardView';
import { allQueueConfigs } from './queues/queueConfig';
import PersistentMenu from './components/PersistentMenu';

const taskRecords = rawTaskRecords as TaskRecord[];
const initialTasks: Task[] = taskRecords.map((record) => adaptTaskRecordToTask(record));
const initialActivities: Activity[] = taskRecords.flatMap((record) => adaptActivityThread(record));
const currentUser = 'Rohan';

const initialSignals: SignalBanner[] = [
  {
    id: 'signal-1',
    title: 'AI auto-resolved 12 requests',
    message: 'Review guardrail exceptions before EOD.',
    tone: 'success',
  },
  {
    id: 'signal-2',
    title: 'Risk detector flagged SLA breaches',
    message: '3 incidents exceeded SLA in the last hour.',
    tone: 'alert',
  },
  {
    id: 'signal-3',
    title: 'New automation template',
    message: 'Quick win playbook deployed for partner access flow.',
    tone: 'info',
  },
];

const App: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [activities, setActivities] = useState<Activity[]>(initialActivities);
  const [signals, setSignals] = useState<SignalBanner[]>(initialSignals);

  const handleTaskAction = (taskId: string, action: 'ai' | 'escalate' | 'resolve') => {
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== taskId) return task;
        if (action === 'ai') {
          return { ...task, status: 'In Progress' };
        }
        if (action === 'escalate') {
          return { ...task, queue: 'L1 Support', status: 'Escalated' };
        }
        if (action === 'resolve') {
          return { ...task, status: 'Resolved' };
        }
        return task;
      })
    );

    const activityMessage =
      action === 'ai'
        ? 'AI applied suggested resolution.'
        : action === 'escalate'
        ? 'Escalated to L1 Support.'
        : 'Marked as resolved.';

    const actorType: Activity['actorType'] =
      action === 'ai' ? 'AI' : action === 'escalate' ? 'SYSTEM' : 'USER';

    const actorName =
      action === 'ai' ? 'AI Assistant' : action === 'escalate' ? 'Routing Engine' : currentUser;

    const newActivity: Activity = {
      id: `ACT-${Date.now()}`,
      taskId,
      actorType,
      actorName,
      timestamp: new Date().toISOString(),
      message: activityMessage,
    };

    setActivities((prev) => [...prev, newActivity]);
  };

  const handleAddNote = (taskId: string, note: string) => {
    const newActivity: Activity = {
      id: `ACT-${Date.now()}`,
      taskId,
      actorType: 'USER',
      actorName: currentUser,
      timestamp: new Date().toISOString(),
      message: note,
    };
    setActivities((prev) => [...prev, newActivity]);
  };

  const handleDismissSignal = (id: string) => {
    setSignals((prev) => prev.filter((signal) => signal.id !== id));
  };

  return (
    <div style={styles.appFrame}>
      <PersistentMenu viewMode="dashboard" onSelectHome={() => {}} />
      <div style={styles.mainContent}>
        <DashboardView
          tasks={tasks}
          activities={activities}
          queueConfigs={allQueueConfigs}
          signals={signals}
          onDismissSignal={handleDismissSignal}
          onTaskAction={handleTaskAction}
          onAddNote={handleAddNote}
        />
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  appFrame: {
    display: 'flex',
    minHeight: '100vh',
    background: 'unset',
    backgroundImage: 'none',
    gap: 24,
    padding: 20,
    color: 'rgba(0, 0, 0, 0.2)',
  },
  mainContent: {
    flex: 1,
    minHeight: '100vh',
    position: 'relative',
  },
};

export default App;
