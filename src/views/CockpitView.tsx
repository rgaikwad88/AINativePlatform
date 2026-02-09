import React, { useMemo, useState, useEffect } from 'react';
import { Task, Activity, SortMode } from '../types/models';
import { QueueConfig } from '../queues/queueConfig';
import { computeFocusScore, formatMinutes } from '../utils/taskMetrics';

type NavOption = 'my_work' | 'team_queues' | 'autonomy_views' | 'settings';

interface CockpitViewProps {
  tasks: Task[];
  activities: Activity[];
  onTaskAction: (taskId: string, action: 'ai' | 'escalate' | 'resolve') => void;
  onAddNote: (taskId: string, note: string) => void;
  onBackToDashboard?: () => void;
  queueConfig?: QueueConfig;
  variant?: 'full' | 'overlay';
}

const autonomyMeta: Record<Task['autonomyLevel'], { label: string; description: string; color: string }> = {
  0: { label: 'Manual', description: 'Requires full agent attention.', color: '#8d99ae' },
  1: { label: 'Assisted', description: 'AI provides suggestions, agent drives.', color: '#6c63ff' },
  2: { label: 'Partial automation', description: 'AI executes templates with oversight.', color: '#4ecca3' },
  3: { label: 'Conditional autonomy', description: 'AI handles based on guardrails.', color: '#21a0a0' },
  4: { label: 'High autonomy', description: 'AI resolves unless exceptions arise.', color: '#0479bf' },
};

const navOptions: { key: NavOption; label: string }[] = [
  { key: 'my_work', label: 'My Work' },
  { key: 'team_queues', label: 'Team Queues' },
  { key: 'autonomy_views', label: 'Autonomy Views' },
  { key: 'settings', label: 'Settings' },
];

const priorityOrder: Task['priority'][] = ['P1', 'P2', 'P3', 'P4'];
const currentUser = 'Rohan';

const groupActivitiesByTask = (activities: Activity[]) =>
  activities.reduce<Record<string, Activity[]>>((acc, activity) => {
    if (!acc[activity.taskId]) {
      acc[activity.taskId] = [];
    }
    acc[activity.taskId].push(activity);
    return acc;
  }, {});

const CockpitView: React.FC<CockpitViewProps> = ({
  tasks,
  activities,
  onTaskAction,
  onAddNote,
  onBackToDashboard,
  queueConfig,
  variant = 'full',
}) => {
  const [navSelection, setNavSelection] = useState<NavOption>('my_work');
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [autonomyFilter, setAutonomyFilter] = useState<'all' | Task['autonomyLevel']>('all');
  const [sortMode, setSortMode] = useState<SortMode>('focus');
  const [noteText, setNoteText] = useState('');
  const [isActivityOpen, setIsActivityOpen] = useState(true);
  const [taskListWidth, setTaskListWidth] = useState(1.8);

  useEffect(() => {
    if (queueConfig) {
      setSortMode(queueConfig.defaultSort);
      setNavSelection('team_queues');
    }
  }, [queueConfig?.id]);

  const activityByTask = useMemo(() => groupActivitiesByTask(activities), [activities]);

  const filteredTasks = useMemo(() => {
    let result = tasks;
    if (queueConfig) {
      const now = new Date();
      result = result.filter((task) => queueConfig.filter(task, { now }));
    }

    if (navSelection === 'my_work') {
      result = result.filter((task) => task.assignee === currentUser);
    } else if (navSelection === 'autonomy_views') {
      result = result.filter((task) => task.autonomyLevel >= 2);
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (task) =>
          task.title.toLowerCase().includes(term) ||
          task.id.toLowerCase().includes(term) ||
          task.queue.toLowerCase().includes(term)
      );
    }

    if (autonomyFilter !== 'all') {
      result = result.filter((task) => task.autonomyLevel === autonomyFilter);
    }

    return result;
  }, [tasks, queueConfig, navSelection, searchTerm, autonomyFilter]);

  const tasksWithScore = useMemo(
    () =>
      filteredTasks.map((task) => ({
        ...task,
        focusScore: computeFocusScore(task),
      })),
    [filteredTasks]
  );

  const sortedTasks = useMemo(() => {
    const sorted = [...tasksWithScore];
    if (sortMode === 'focus') {
      sorted.sort((a, b) => b.focusScore - a.focusScore);
    } else {
      sorted.sort((a, b) => priorityOrder.indexOf(a.priority) - priorityOrder.indexOf(b.priority));
    }
    return sorted;
  }, [tasksWithScore, sortMode]);

  useEffect(() => {
    if (navSelection === 'settings') {
      return;
    }
    if (!sortedTasks.length) {
      setSelectedTaskId('');
      return;
    }
    const exists = sortedTasks.some((task) => task.id === selectedTaskId);
    if (!selectedTaskId || !exists) {
      setSelectedTaskId(sortedTasks[0].id);
    }
  }, [sortedTasks, selectedTaskId, navSelection]);

  const selectedTask =
    navSelection === 'settings' ? undefined : tasks.find((task) => task.id === selectedTaskId);

  const showToolbarBackButton = Boolean(onBackToDashboard && variant !== 'overlay');
  const shellStyle =
    variant === 'overlay' ? { ...styles.appShell, ...styles.appShellOverlay } : styles.appShell;

  const handleNavChange = (option: NavOption) => {
    setNavSelection(option);
    if (option === 'settings') {
      setSelectedTaskId('');
    }
  };

  const handleTaskAction = (taskId: string, action: 'ai' | 'escalate' | 'resolve') => {
    onTaskAction(taskId, action);
  };

  const handleAddNote = () => {
    if (!selectedTaskId || !noteText.trim()) return;
    onAddNote(selectedTaskId, noteText.trim());
    setNoteText('');
  };

  return (
    <div style={shellStyle} data-component="AppShell" data-testid="app-shell">
      <style>{globalStyles}</style>
      <div style={{ ...styles.topToolbar, ...(variant === 'overlay' ? styles.overlayToolbar : {}) }}>
        {showToolbarBackButton && (
          <button
            style={{ ...styles.backButton, ...(variant === 'overlay' ? styles.overlayBackButton : {}) }}
            onClick={onBackToDashboard}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
              fullscreen_exit
            </span>
            Back to Dashboard
          </button>
        )}
        {queueConfig && (
          <span style={styles.focusChip}>
            Focused on <strong>{queueConfig.title}</strong>
          </span>
        )}
      </div>
      {/* Header hidden per request */}
      <div style={styles.appContainer} data-component="AppContainer" data-testid="app-container">
        <NavColumn options={navOptions} selection={navSelection} onSelect={handleNavChange} />
        <div
          style={styles.resizableColumnsContainer}
          data-resizable-container
          data-component="ResizableColumnsContainer"
          data-testid="resizable-columns"
        >
          <div
            style={{ ...styles.taskColumn, flex: taskListWidth }}
            data-component="TaskListSection"
            data-testid="tasklist-section"
          >
            <TaskListColumn
              tasks={sortedTasks}
              selectedTaskId={selectedTaskId}
              onSelectTask={setSelectedTaskId}
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              autonomyFilter={autonomyFilter}
              onAutonomyFilterChange={setAutonomyFilter}
              sortMode={sortMode}
              onSortModeChange={setSortMode}
              queueConfig={queueConfig}
            />
          </div>
          <ResizableDivider
            totalFlex={taskListWidth + 1.5}
            onResize={(delta) => {
              setTaskListWidth((prev) => Math.max(0.8, Math.min(3, prev + delta)));
            }}
          />
          <div
            style={{ ...styles.detailsSection, flex: 1.5, minWidth: 0 }}
            data-component="DetailsSection"
            data-testid="details-section"
          >
            <div style={styles.detailsColumn} data-component="DetailsColumnWrapper" data-testid="details-column">
              <DetailsColumn task={selectedTask} navSelection={navSelection} onAction={handleTaskAction} />
            </div>
            <ActivityDrawer
              open={isActivityOpen}
              onClose={() => setIsActivityOpen(false)}
              activities={selectedTask ? activityByTask[selectedTask.id] || [] : []}
              noteText={noteText}
              onNoteChange={setNoteText}
              onAddNote={handleAddNote}
              hasTask={Boolean(selectedTask)}
            />
            <UtilityRail
              onActivityClick={() => setIsActivityOpen((prev) => !prev)}
              activityOpen={isActivityOpen}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

interface NavColumnProps {
  options: { key: NavOption; label: string }[];
  selection: NavOption;
  onSelect: (option: NavOption) => void;
}

const NavColumn: React.FC<NavColumnProps> = ({ options, selection, onSelect }) => (
  <div style={styles.navColumn} data-component="NavColumn" data-testid="nav-column">
    <h3 style={styles.columnTitle}>Navigation</h3>
    {options.map((option) => (
      <button
        key={option.key}
        onClick={() => onSelect(option.key)}
        className="nav-button"
        style={{
          ...styles.navItem,
          backgroundColor: selection === option.key ? '#0b6fb4' : '#fff',
          color: selection === option.key ? '#fff' : '#0b6fb4',
          borderColor: selection === option.key ? '#0b6fb4' : '#94a3b8',
        }}
      >
        {option.label}
      </button>
    ))}
  </div>
);

interface ResizableDividerProps {
  onResize: (delta: number) => void;
  totalFlex: number;
}

const HeaderNav: React.FC = () => {
  const links = ['All', 'Favorites', 'History'];
  const actionIcons = ['auto_awesome', 'language', 'chat', 'help', 'notifications'];
  return (
    <header style={styles.headerNav} data-component="HeaderNav" data-testid="header-nav">
      <div style={styles.headerLeft} data-component="HeaderNavLeft" data-testid="header-left">
        <div style={styles.logoWrap}>
          <div style={styles.logoGlyph}>
            <span style={{ color: '#f97316' }}>▲</span>
            <span style={{ color: '#22d3ee' }}>●</span>
            <span style={{ color: '#84cc16' }}>■</span>
          </div>
          <span style={styles.logoText}>alectri</span>
        </div>
        <div style={styles.headerLinks}>
          {links.map((link) => (
            <button key={link} style={styles.headerLinkButton}>
              {link}
            </button>
          ))}
          <button style={styles.headerLinkButton}>⋮</button>
        </div>
      </div>
      <div style={styles.headerCenter} data-component="HeaderNavCenter" data-testid="header-center">
        <div style={styles.workspacePill} data-component="WorkspacePill" data-testid="workspace-pill">
          Task Management Workspace
          <span className="material-symbols-outlined" style={{ fontSize: 18, color: '#facc15' }}>
            star
          </span>
        </div>
        <div style={styles.headerSearch} data-component="HeaderSearch" data-testid="header-search">
          <span className="material-symbols-outlined">search</span>
          <input
            type="text"
            placeholder="Search"
            style={styles.headerSearchInput}
            className="header-search-input"
          />
        </div>
      </div>
      <div style={styles.headerRight} data-component="HeaderNavRight" data-testid="header-right">
        {actionIcons.map((icon) => (
          <button key={icon} style={styles.headerIconButton}>
            <span className="material-symbols-outlined">{icon}</span>
          </button>
        ))}
        <div style={styles.headerAvatar}>R</div>
      </div>
    </header>
  );
};

const ResizableDivider: React.FC<ResizableDividerProps> = ({ onResize, totalFlex }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [startX, setStartX] = useState(0);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setStartX(e.clientX);
    e.preventDefault();
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const deltaX = e.clientX - startX;
      const container = document.querySelector('[data-resizable-container]') as HTMLElement;
      if (container) {
        const totalWidth = container.offsetWidth;
        const deltaRatio = (deltaX / totalWidth) * totalFlex;
        onResize(deltaRatio);
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isDragging, startX, onResize, totalFlex]);

  return (
    <div
      style={{
        ...styles.resizableDivider,
        backgroundColor: isDragging || isHovering ? '#dbeafe' : 'transparent',
      }}
      data-component="ResizableDivider"
      data-testid="resizable-divider"
      onMouseDown={handleMouseDown}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    />
  );
};

interface TaskListColumnProps {
  tasks: (Task & { focusScore: number })[];
  selectedTaskId: string;
  onSelectTask: (id: string) => void;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  autonomyFilter: 'all' | Task['autonomyLevel'];
  onAutonomyFilterChange: (value: 'all' | Task['autonomyLevel']) => void;
  sortMode: SortMode;
  onSortModeChange: (mode: SortMode) => void;
  queueConfig?: QueueConfig;
}

const TaskListColumn: React.FC<TaskListColumnProps> = ({
  tasks,
  selectedTaskId,
  onSelectTask,
  searchTerm,
  onSearchChange,
  autonomyFilter,
  onAutonomyFilterChange,
  sortMode,
  onSortModeChange,
  queueConfig,
}) => (
  <div style={styles.taskColumn}>
    <div style={styles.taskHeader}>
      <div>
        <h3 style={styles.columnTitle}>Tasks</h3>
        <p style={styles.helperText}>
          Ordering powered by AI Focus Score combining priority, SLA, and autonomy level.
        </p>
        {queueConfig && (
          <p style={{ ...styles.helperText, color: '#0f766e' }}>
            {tasks.length} records from <strong>{queueConfig.title}</strong>
          </p>
        )}
      </div>
      <div style={styles.sortToggle}>
        <span style={{ fontSize: 13 }}>Sort by:</span>
        <button
          className="sort-button"
          style={{
            ...styles.sortButton,
            backgroundColor: sortMode === 'priority' ? '#0b6fb4' : '#fff',
            color: sortMode === 'priority' ? '#fff' : '#0b6fb4',
            borderColor: sortMode === 'priority' ? '#0b6fb4' : '#94a3b8',
          }}
          onClick={() => onSortModeChange('priority')}
        >
          Priority
        </button>
        <button
          className="sort-button"
          style={{
            ...styles.sortButton,
            backgroundColor: sortMode === 'focus' ? '#0b6fb4' : '#fff',
            color: sortMode === 'focus' ? '#fff' : '#0b6fb4',
            borderColor: sortMode === 'focus' ? '#0b6fb4' : '#94a3b8',
          }}
          onClick={() => onSortModeChange('focus')}
        >
          AI Focus Score
        </button>
      </div>
    </div>
    <div style={styles.filtersRow}>
      <input
        type="text"
        placeholder="Search by title, ID, or queue"
        value={searchTerm}
        onChange={(e) => onSearchChange(e.target.value)}
        style={styles.searchInput}
      />
      <select
        value={autonomyFilter}
        onChange={(e) =>
          onAutonomyFilterChange(
            e.target.value === 'all' ? 'all' : (Number(e.target.value) as Task['autonomyLevel'])
          )
        }
        style={styles.dropdown}
      >
        <option value="all">All levels</option>
        {[0, 1, 2, 3, 4].map((level) => (
          <option key={level} value={level}>
            Autonomy L{level}
          </option>
        ))}
      </select>
    </div>
    <div style={styles.taskList}>
      {tasks.map((task) => (
        <div
          key={task.id}
          className="task-row"
          style={{
            ...styles.taskRow,
            borderColor: selectedTaskId === task.id ? '#1f6feb' : 'transparent',
            backgroundColor: selectedTaskId === task.id ? '#eff6ff' : '#fff',
          }}
          onClick={() => onSelectTask(task.id)}
        >
          <div style={styles.taskTopRow}>
            <span style={{ ...styles.priorityBadge, ...priorityStyles[task.priority] }}>{task.priority}</span>
            <span
              style={{
                ...styles.autonomyPill,
                color: autonomyMeta[task.autonomyLevel].color,
                borderColor: autonomyMeta[task.autonomyLevel].color,
                backgroundColor: `${autonomyMeta[task.autonomyLevel].color}15`,
              }}
            >
              L{task.autonomyLevel} · {autonomyMeta[task.autonomyLevel].label}
            </span>
            <span style={styles.queueText}>{task.queue}</span>
          </div>
          <div style={styles.taskBody}>
            <div style={{ flex: 1 }}>
              <h4 style={styles.taskTitle}>{task.title}</h4>
              <p style={styles.taskDescription}>{task.shortDescription}</p>
            </div>
            <div style={styles.taskMeta}>
              <span style={styles.focusScore}>Focus {Math.round(task.focusScore)}</span>
              <span style={styles.slaText}>{formatMinutes(task.slaMinutesRemaining)}</span>
            </div>
          </div>
        </div>
      ))}
      {!tasks.length && <p style={styles.emptyState}>No tasks match the current filters.</p>}
    </div>
  </div>
);

interface DetailsColumnProps {
  task?: Task;
  navSelection: NavOption;
  onAction: (taskId: string, action: 'ai' | 'escalate' | 'resolve') => void;
}

const DetailsColumn: React.FC<DetailsColumnProps> = ({ task, navSelection, onAction }) => {
  if (navSelection === 'settings') {
    return (
      <div style={styles.detailsColumn}>
        <h3 style={styles.columnTitle}>Settings</h3>
        <p style={{ color: '#475467', lineHeight: 1.5 }}>
          Future space for preferences, AI controls, guardrails, and notification routing. Prototype
          focus is on showcasing a multi-panel cockpit layout.
        </p>
      </div>
    );
  }

  if (!task) {
    return (
      <div style={styles.detailsColumn}>
        <p style={styles.emptyState}>Select a task to view details.</p>
      </div>
    );
  }

  const meta = autonomyMeta[task.autonomyLevel];
  return (
    <div style={styles.detailsColumn}>
      <div style={styles.detailsHeader}>
        <h3 style={styles.columnTitle}>Details</h3>
        <span style={styles.taskId}>{task.id}</span>
      </div>
      <h2 style={{ margin: '4px 0 8px' }}>{task.title}</h2>
      <p style={{ color: '#475467', marginBottom: 16 }}>{task.shortDescription}</p>
      <div style={styles.detailsGrid}>
        <div>
          <label>Priority</label>
          <p>{task.priority}</p>
        </div>
        <div>
          <label>Autonomy Level</label>
          <p>
            L{task.autonomyLevel} · {meta.label}
          </p>
        </div>
        <div>
          <label>Queue</label>
          <p>{task.queue}</p>
        </div>
        <div>
          <label>Status</label>
          <p>{task.status}</p>
        </div>
        <div>
          <label>SLA</label>
          <p>{formatMinutes(task.slaMinutesRemaining)}</p>
        </div>
        <div>
          <label>Last Updated</label>
          <p>{new Date(task.updatedAt).toLocaleString()}</p>
        </div>
      </div>
      <div style={{ marginBottom: 24 }}>
        <label>Long Description</label>
        <p style={{ color: '#1f2933', lineHeight: 1.4 }}>{task.longDescription}</p>
      </div>
      <div style={styles.autonomyPanel}>
        <strong>Autonomy Panel</strong>
        <p style={{ margin: '8px 0', color: '#1f2933' }}>{meta.description}</p>
        <p style={{ margin: 0, color: '#475467' }}>
          Recommended next step:{' '}
          {task.autonomyLevel >= 2 ? 'Let AI propose resolution.' : 'Gather more context before automation.'}
        </p>
      </div>
      <div style={styles.actionButtons}>
        <button
          className="action-button"
          onClick={() => onAction(task.id, 'ai')}
          style={{ ...styles.actionButton, borderColor: '#0e7490', color: '#0e7490', backgroundColor: '#fff' }}
        >
          Apply AI Suggestion
        </button>
        <button
          className="action-button"
          onClick={() => onAction(task.id, 'escalate')}
          style={{ ...styles.actionButton, borderColor: '#b45309', color: '#b45309', backgroundColor: '#fff' }}
        >
          Escalate to L1 Support
        </button>
        <button
          className="action-button"
          onClick={() => onAction(task.id, 'resolve')}
          style={{ ...styles.actionButton, borderColor: '#15803d', color: '#15803d', backgroundColor: '#fff' }}
        >
          Mark as Resolved
        </button>
      </div>
    </div>
  );
};

interface ActivityDrawerProps {
  open: boolean;
  onClose: () => void;
  activities: Activity[];
  noteText: string;
  onNoteChange: (value: string) => void;
  onAddNote: () => void;
  hasTask: boolean;
}

const actorIcons: Record<Activity['actorType'], string> = {
  USER: 'stylus_note',
  SYSTEM: 'notifications',
  AI: 'smart_toy',
};

const actorBadges: Record<Activity['actorType'], string> = {
  USER: 'Internal',
  SYSTEM: 'System',
  AI: 'AI Assist',
};

const actorBackgrounds: Record<Activity['actorType'], string> = {
  USER: '#fde68a',
  SYSTEM: '#e0f2fe',
  AI: '#ede9fe',
};

interface UtilityRailProps {
  onActivityClick: () => void;
  activityOpen: boolean;
}

const utilityButtons = [
  { id: 'activity', label: 'Activity Stream', icon: 'monitor_heart' },
  { id: 'insights', label: 'Insights', icon: 'auto_awesome' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar_today' },
  { id: 'attachments', label: 'Attachments', icon: 'attach_file' },
  { id: 'docs', label: 'Docs', icon: 'description' },
  { id: 'notes', label: 'Notes', icon: 'note_stack' },
  { id: 'mail', label: 'Comms', icon: 'mail' },
];

const UtilityRail: React.FC<UtilityRailProps> = ({ onActivityClick, activityOpen }) => {
  return (
    <div style={styles.utilityRail} data-component="UtilityRail" data-testid="utility-rail">
      <div style={styles.utilityRailButtons}>
        {utilityButtons.map((btn) => {
          const isActivity = btn.id === 'activity';
          const active = isActivity && activityOpen;
          return (
            <button
              key={btn.id}
              title={btn.label}
              style={{
                ...styles.utilityRailButton,
                backgroundColor: active ? '#0b6fb4' : 'transparent',
                color: active ? '#fff' : '#0f172a',
              }}
              onClick={isActivity ? onActivityClick : undefined}
            >
              <span className="material-symbols-outlined" style={styles.utilityRailIcon}>
                {btn.icon}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const ActivityDrawer: React.FC<ActivityDrawerProps> = ({
  open,
  onClose,
  activities,
  noteText,
  onNoteChange,
  onAddNote,
  hasTask,
}) => {
  const ordered = [...activities].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
  const baseShadow = styles.activityDrawer.boxShadow ?? 'none';
  const drawerStyle: React.CSSProperties = {
    ...styles.activityDrawer,
    width: open ? 360 : 0,
    padding: open ? '24px 20px' : '24px 0',
    borderLeft: open ? '1px solid #e2e8f0' : 'none',
    boxShadow: open ? baseShadow : 'none',
    opacity: open ? 1 : 0,
    pointerEvents: open ? 'auto' : 'none',
  };

  return (
    <div style={drawerStyle} data-component="ActivityDrawer" data-testid="activity-drawer">
      <div style={styles.activityDrawerHeader}>
        <div>
          <h3 style={{ margin: 0 }}>Activity Stream</h3>
          <p style={{ margin: 0, color: '#475467', fontSize: 13 }}>
            Actions and notes for the selected record
          </p>
        </div>
        <div style={styles.activityHeaderIcons}>
          <span title="Filter">⏷</span>
          <span title="Search">🔍</span>
          <span title="Sort">⇅</span>
          <span title="Pop out">↗</span>
          <button style={styles.drawerCloseButton} onClick={onClose}>
            ×
          </button>
        </div>
      </div>
      <div style={styles.activityFeed}>
        {!hasTask && <p style={styles.emptyState}>Select a task to view the activity thread.</p>}
        {hasTask &&
          ordered.map((activity) => (
            <div key={activity.id} style={styles.activityCard}>
              <div
                style={{
                  ...styles.activityIcon,
                  backgroundColor: actorBackgrounds[activity.actorType],
                }}
              >
                <span className="material-symbols-outlined" style={styles.activityIconSymbol}>
                  {actorIcons[activity.actorType]}
                </span>
              </div>
              <div style={{ flex: 1 }}>
                <div style={styles.activityTitleRow}>
                  <strong>{activity.actorName}</strong>
                  <span style={{ color: '#475467', fontSize: 12 }}>
                    {new Date(activity.timestamp).toLocaleString()}
                  </span>
                </div>
                <p style={{ margin: '2px 0 6px', color: '#1f2933' }}>{activity.message}</p>
                <div style={styles.activityMetaRow}>
                  <span style={styles.activityFieldLabel}>Channel</span>
                  <span style={styles.activityFieldValue}>{actorBadges[activity.actorType]}</span>
                  {activity.actorType === 'USER' && <span style={styles.activityTag}>Internal</span>}
                </div>
              </div>
            </div>
          ))}
        {hasTask && !activities.length && <p style={styles.emptyState}>No activity yet.</p>}
      </div>
      <div style={styles.drawerNoteInputWrapper}>
        <input
          type="text"
          placeholder="Add internal note…"
          value={noteText}
          onChange={(e) => onNoteChange(e.target.value)}
          style={styles.noteInput}
          disabled={!hasTask}
        />
        <button onClick={onAddNote} style={styles.addNoteButton} disabled={!hasTask || !noteText.trim()}>
          Add
        </button>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  appShell: {
    height: '100vh',
    backgroundColor: '#f8fafc',
    position: 'relative',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
    transition: 'transform 0.3s ease, opacity 0.3s ease',
  },
  appShellOverlay: {
    height: '100%',
  },
  overlayToolbar: {
    backgroundColor: 'rgba(2,6,23,0.7)',
    border: '1px solid rgba(15,23,42,0.4)',
    color: '#f8fafc',
  },
  overlayBackButton: {
    background: 'rgba(15,23,42,0.7)',
    border: '1px solid rgba(255,255,255,0.2)',
  },
  topToolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '10px 24px',
    backgroundColor: '#e0f2fe',
    borderBottom: '1px solid #bae6fd',
  },
  backButton: {
    border: 'none',
    background: '#0b6fb4',
    color: '#fff',
    padding: '6px 14px',
    borderRadius: 999,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    cursor: 'pointer',
    fontWeight: 600,
  },
  focusChip: {
    borderRadius: 999,
    padding: '4px 12px',
    backgroundColor: '#fef3c7',
    color: '#92400e',
    fontSize: 13,
  },
  headerNav: {
    height: 72,
    backgroundColor: '#022b3a',
    color: '#e2e8f0',
    display: 'grid',
    gridTemplateColumns: '1.1fr 1.2fr auto',
    alignItems: 'center',
    padding: '0 32px',
    gap: 24,
    boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 24,
  },
  logoWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  logoGlyph: {
    display: 'flex',
    gap: 2,
    fontSize: 16,
  },
  logoText: {
    fontSize: 20,
    fontWeight: 700,
    letterSpacing: 0.5,
  },
  headerLinks: {
    display: 'flex',
    gap: 12,
  },
  headerLinkButton: {
    border: 'none',
    background: 'transparent',
    color: '#e2e8f0',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: 15,
  },
  headerCenter: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
  },
  workspacePill: {
    border: '1px solid #1f9d55',
    borderRadius: 999,
    padding: '10px 16px',
    color: '#f8fafc',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  headerSearch: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    borderRadius: 999,
    padding: '10px 16px',
    backgroundColor: '#0c3f56',
  },
  headerSearchInput: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: '#f1f5f9',
    fontSize: 15,
    caretColor: '#f1f5f9',
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'flex-end',
  },
  headerIconButton: {
    border: '1px solid rgba(255,255,255,0.2)',
    background: 'transparent',
    borderRadius: 999,
    width: 36,
    height: 36,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#e2e8f0',
    cursor: 'pointer',
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: '50%',
    background: 'linear-gradient(135deg,#22d3ee,#84cc16)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#0f172a',
    fontWeight: 700,
  },
  appContainer: {
    display: 'grid',
    gridTemplateColumns: '180px 1fr',
    flex: 1,
    width: '100%',
    color: '#0f172a',
    minHeight: 0,
  },
  resizableColumnsContainer: {
    display: 'flex',
    height: '100%',
    overflow: 'hidden',
  } as React.CSSProperties,
  resizableDivider: {
    width: 18,
    cursor: 'col-resize',
    flexShrink: 0,
    position: 'relative',
    transition: 'background-color 0.2s ease',
    borderLeft: '1px solid #e2e8f0',
    borderRight: '1px solid #e2e8f0',
    minHeight: 0,
  } as React.CSSProperties,
  columnTitle: {
    margin: 0,
  },
  navColumn: {
    borderRight: '1px solid #e2e8f0',
    padding: '24px 16px',
    backgroundColor: '#fff',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  navItem: {
    border: '1px solid #94a3b8',
    borderRadius: 999,
    padding: '8px 14px',
    textAlign: 'left',
    cursor: 'pointer',
    fontWeight: 600,
    transition: 'background 0.2s ease',
    backgroundColor: '#fff',
  },
  taskColumn: {
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    minWidth: 0,
  },
  taskHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
  },
  helperText: {
    margin: '4px 0 0',
    color: '#475467',
    fontSize: 13,
  },
  sortToggle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  sortButton: {
    border: '1px solid #94a3b8',
    borderRadius: 999,
    padding: '8px 14px',
    cursor: 'pointer',
    fontWeight: 600,
    backgroundColor: '#fff',
    display: 'inline-flex',
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 140,
    maxWidth: 160,
    flexShrink: 0,
  },
  filtersRow: {
    marginTop: 16,
    display: 'flex',
    gap: 12,
  },
  searchInput: {
    flex: 1,
    padding: '10px 12px',
    borderRadius: 8,
    border: '1px solid #cbd5f5',
    backgroundColor: '#fff',
  },
  dropdown: {
    padding: '10px 12px',
    borderRadius: 8,
    border: '1px solid #cbd5f5',
    backgroundColor: '#fff',
  },
  taskList: {
    marginTop: 16,
    overflowY: 'auto',
    paddingRight: 8,
  },
  taskRow: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.08)',
    cursor: 'pointer',
    border: '2px solid transparent',
    transition: 'all 0.2s ease',
  },
  taskTopRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  priorityBadge: {
    borderRadius: 999,
    padding: '2px 10px',
    fontSize: 12,
    fontWeight: 600,
    color: '#fff',
    display: 'inline-flex',
    alignItems: 'center',
  },
  autonomyPill: {
    borderRadius: 999,
    padding: '4px 10px',
    fontSize: 12,
    fontWeight: 600,
    border: '1px solid transparent',
    backgroundColor: '#fff',
  },
  queueText: {
    fontSize: 12,
    color: '#0b6fb4',
    border: '1px solid #cbd5f5',
    borderRadius: 999,
    padding: '2px 10px',
  },
  taskBody: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 16,
  },
  taskTitle: {
    margin: 0,
    fontSize: 16,
  },
  taskDescription: {
    margin: '4px 0 0',
    color: '#475467',
    fontSize: 13,
  },
  taskMeta: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 4,
    fontSize: 13,
    color: '#334155',
  },
  focusScore: {
    fontWeight: 600,
    borderRadius: 999,
    border: '1px solid #cbd5f5',
    padding: '2px 10px',
  },
  slaText: {
    color: '#0f172a',
  },
  emptyState: {
    marginTop: 32,
    color: '#94a3b8',
  },
  detailsSection: {
    display: 'flex',
    height: '100%',
    overflow: 'hidden',
  },
  detailsColumn: {
    borderRight: '1px solid #e2e8f0',
    padding: '24px',
    overflowY: 'auto',
    flex: 1,
    minWidth: 0,
  },
  detailsHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  taskId: {
    fontSize: 14,
    color: '#475467',
  },
  detailsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: 12,
    marginBottom: 24,
  },
  autonomyPanel: {
    backgroundColor: '#e0f2fe',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    border: '1px solid #bae6fd',
  },
  actionButtons: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  actionButton: {
    borderRadius: 999,
    padding: '12px 18px',
    fontWeight: 600,
    cursor: 'pointer',
    border: '1px solid',
    backgroundColor: '#fff',
    transition: 'background 0.2s ease',
  },
  activityDrawer: {
    height: '100%',
    backgroundColor: '#fff',
    boxShadow: '-8px 0 24px rgba(15,23,42,0.12)',
    borderLeft: '1px solid #e2e8f0',
    display: 'flex',
    flexDirection: 'column',
    padding: '24px 20px',
    transition: 'width 0.3s ease, opacity 0.2s ease',
    flexShrink: 0,
    overflow: 'hidden',
  },
  activityDrawerHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    gap: 12,
  },
  activityHeaderIcons: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    color: '#475467',
    fontSize: 18,
  },
  drawerCloseButton: {
    border: '1px solid #cbd5f5',
    borderRadius: 999,
    width: 28,
    height: 28,
    cursor: 'pointer',
    backgroundColor: '#fff',
  },
  activityFeed: {
    flex: 1,
    overflowY: 'auto',
    marginTop: 12,
    paddingRight: 8,
  },
  activityCard: {
    display: 'flex',
    gap: 12,
    borderRadius: 12,
    border: '1px solid #e2e8f0',
    padding: 12,
    marginBottom: 12,
    backgroundColor: '#fff',
  },
  activityIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#e0f2fe',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 18,
  },
  activityIconSymbol: {
    fontSize: 20,
    color: '#0f172a',
  },
  activityTitleRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  activityMetaRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 12,
    color: '#475467',
  },
  activityFieldLabel: {
    fontWeight: 600,
  },
  activityFieldValue: {
    color: '#0b6fb4',
  },
  activityTag: {
    marginLeft: 'auto',
    padding: '2px 10px',
    borderRadius: 999,
    backgroundColor: '#fef3c7',
    color: '#92400e',
    fontWeight: 600,
    fontSize: 12,
  },
  drawerNoteInputWrapper: {
    paddingTop: 12,
    display: 'flex',
    gap: 8,
  },
  noteInput: {
    flex: 1,
    borderRadius: 8,
    border: '1px solid #cbd5f5',
    padding: '10px 12px',
    backgroundColor: '#fff',
  },
  addNoteButton: {
    border: 'none',
    borderRadius: 8,
    backgroundColor: '#0b6fb4',
    color: '#fff',
    padding: '0 16px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  utilityRail: {
    width: 72,
    height: '100%',
    backgroundColor: '#cfe4ef',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    paddingTop: 16,
    borderLeft: '1px solid #94a3b8',
    flexShrink: 0,
  },
  utilityRailButtons: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    width: '100%',
    marginTop: 8,
  },
  utilityRailButton: {
    border: 'none',
    borderRadius: 12,
    width: '100%',
    height: 44,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    background: 'transparent',
    fontSize: 18,
    transition: 'background 0.2s ease',
  },
  utilityRailIcon: {
    pointerEvents: 'none',
    fontSize: 22,
  },
};

const priorityStyles: Record<Task['priority'], React.CSSProperties> = {
  P1: { backgroundColor: '#dc2626' },
  P2: { backgroundColor: '#ea580c' },
  P3: { backgroundColor: '#0ea5e9' },
  P4: { backgroundColor: '#64748b' },
};

const globalStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,400,0,0');
  * {
    box-sizing: border-box;
  }
  body, #root {
    margin: 0;
    height: 100vh;
    background: #f8fafc;
    overflow-x: hidden;
  }
  button, input, select {
    font-family: inherit;
  }
  .header-search-input::placeholder {
    color: rgba(241, 245, 249, 0.8);
  }
  .material-symbols-outlined {
    font-family: 'Material Symbols Outlined';
    font-weight: normal;
    font-style: normal;
    font-size: 20px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
    letter-spacing: normal;
    text-transform: none;
    white-space: nowrap;
  }
  .task-row:hover {
    box-shadow: 0 6px 12px rgba(15, 23, 42, 0.12);
    transform: translateY(-2px);
  }
  .nav-button:hover,
  .sort-button:hover,
  .action-button:hover,
  button:disabled {
    filter: brightness(0.95);
  }
  button:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`;

export default CockpitView;
