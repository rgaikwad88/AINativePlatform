import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { Task, Activity, SortMode } from '../types/models';
import { QueueConfig, allQueueConfigs } from '../queues/queueConfig';
import { computeFocusScore, formatMinutes } from '../utils/taskMetrics';

export interface SignalBanner {
  id: string;
  title: string;
  message: string;
  tone: 'alert' | 'info' | 'success';
}

interface DashboardViewProps {
  tasks: Task[];
  activities: Activity[];
  queueConfigs?: QueueConfig[];
  signals: SignalBanner[];
  onDismissSignal: (id: string) => void;
  onTaskAction: (taskId: string, action: 'ai' | 'escalate' | 'resolve') => void;
  onAddNote: (taskId: string, note: string) => void;
  lastOpenedQueueId?: string | null;
}

const toneStyles: Record<SignalBanner['tone'], React.CSSProperties> = {
  alert: { backgroundColor: '#fee2e2', borderColor: '#dc2626', color: '#7f1d1d' },
  info: { backgroundColor: '#dbeafe', borderColor: '#1d4ed8', color: '#1e3a8a' },
  success: { backgroundColor: '#dcfce7', borderColor: '#15803d', color: '#14532d' },
};

const autonomyMeta: Record<Task['autonomyLevel'], { label: string; description: string; color: string }> = {
  0: { label: 'Manual', description: 'Requires full agent attention.', color: '#8d99ae' },
  1: { label: 'Assisted', description: 'AI provides suggestions, agent drives.', color: '#6c63ff' },
  2: { label: 'Partial automation', description: 'AI executes templates with oversight.', color: '#4ecca3' },
  3: { label: 'Conditional autonomy', description: 'AI handles based on guardrails.', color: '#21a0a0' },
  4: { label: 'High autonomy', description: 'AI resolves unless exceptions arise.', color: '#0479bf' },
};

const priorityStyles: Record<Task['priority'], React.CSSProperties> = {
  P1: { backgroundColor: '#dc2626' },
  P2: { backgroundColor: '#ea580c' },
  P3: { backgroundColor: '#0ea5e9' },
  P4: { backgroundColor: '#64748b' },
};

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

const DashboardView: React.FC<DashboardViewProps> = ({
  tasks,
  activities,
  queueConfigs = allQueueConfigs,
  signals,
  onDismissSignal,
  onTaskAction,
  onAddNote,
  lastOpenedQueueId,
}) => {
  const now = useMemo(() => new Date(), [tasks.length]);
  const [expandedQueueId, setExpandedQueueId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [sortMode, setSortMode] = useState<SortMode>('focus');
  const [noteText, setNoteText] = useState('');
  const [isActivityOpen, setIsActivityOpen] = useState(true);
  const expandedCardRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const activityByTask = useMemo(() => groupActivitiesByTask(activities), [activities]);

  const handleExpand = useCallback((queueId: string) => {
    const wasExpanded = expandedQueueId === queueId;
    setExpandedQueueId(wasExpanded ? null : queueId);
    
    if (!wasExpanded) {
      // Auto-scroll to expanded card after layout completes
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (expandedCardRef.current) {
            const rect = expandedCardRef.current.getBoundingClientRect();
            const currentScrollY = window.scrollY;
            const targetY = currentScrollY + rect.top - 40;
            window.scrollTo({
              top: Math.max(0, targetY),
              behavior: 'smooth',
            });
          }
        });
      });
    }
  }, [expandedQueueId]);

  const handleCollapse = useCallback(() => {
    setExpandedQueueId(null);
    setSelectedTaskId('');
  }, []);

  // Get tasks for expanded queue
  const expandedConfig = useMemo(() => 
    queueConfigs.find(c => c.id === expandedQueueId), 
    [queueConfigs, expandedQueueId]
  );

  const expandedQueueTasks = useMemo(() => {
    if (!expandedConfig) return [];
    const queueTasks = tasks.filter((task) => expandedConfig.filter(task, { now }));
    const sorted = [...queueTasks].sort((a, b) => {
      if (sortMode === 'focus') {
        return computeFocusScore(b) - computeFocusScore(a);
      }
      return priorityOrder.indexOf(a.priority) - priorityOrder.indexOf(b.priority);
    });
    return sorted.map(t => ({ ...t, focusScore: computeFocusScore(t) }));
  }, [expandedConfig, tasks, now, sortMode]);

  // Auto-select first task when queue expands
  useEffect(() => {
    if (expandedQueueId && expandedQueueTasks.length > 0 && !selectedTaskId) {
      setSelectedTaskId(expandedQueueTasks[0].id);
    }
  }, [expandedQueueId, expandedQueueTasks, selectedTaskId]);

  // Update sort mode when queue changes
  useEffect(() => {
    if (expandedConfig) {
      setSortMode(expandedConfig.defaultSort);
    }
  }, [expandedConfig?.id]);

  const selectedTask = tasks.find((task) => task.id === selectedTaskId);

  const handleAddNote = () => {
    if (!selectedTaskId || !noteText.trim()) return;
    onAddNote(selectedTaskId, noteText.trim());
    setNoteText('');
  };

  return (
    <div style={styles.shell}>
      <style>{globalStyles}</style>
      <header style={styles.hero}>
        <div>
          <p style={styles.overline}>Ops Command</p>
          <h1 style={styles.title}>AI Native Platform Dashboard</h1>
          <p style={styles.subtitle}>Signals, cohorts, and AI-driven guardrails before entering the cockpit.</p>
        </div>
        <div style={styles.heroMetrics}>
          <div>
            <span style={styles.metricLabel}>Total Tasks</span>
            <strong style={styles.metricValue}>{tasks.length}</strong>
          </div>
          <div>
            <span style={styles.metricLabel}>Active Queues</span>
            <strong style={styles.metricValue}>{queueConfigs.length}</strong>
          </div>
        </div>
      </header>

      {!!signals.length && (
        <div style={styles.signalRow}>
          {signals.map((signal) => (
            <div key={signal.id} style={{ ...styles.signalCard, ...toneStyles[signal.tone] }}>
              <div>
                <strong>{signal.title}</strong>
                <p style={styles.signalMessage}>{signal.message}</p>
              </div>
              <button style={styles.dismissButton} onClick={() => onDismissSignal(signal.id)} title="Dismiss signal">
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <div ref={gridRef} style={styles.tilesGrid}>
        {queueConfigs.map((config) => {
          const queueTasks = tasks.filter((task) => config.filter(task, { now }));
          const sorted = [...queueTasks].sort((a, b) => computeFocusScore(b) - computeFocusScore(a));
          const previewLimit = config.previewLimit ?? 2;
          const previews = sorted.slice(0, previewLimit);
          const isLastOpened = config.id === lastOpenedQueueId;
          const isExpanded = config.id === expandedQueueId;

          const isWideCard = config.id === 'ai_prioritized';
          const isQuickWins = config.id === 'quick_wins';
          const quickWinsTasks = isQuickWins ? sorted.slice(0, 4) : [];

          return (
            <article
              key={config.id}
              ref={isExpanded ? expandedCardRef : undefined}
              className={`queue-tile ${isExpanded ? 'expanded' : ''}`}
              style={{
                ...styles.tile,
                ...(isExpanded ? styles.tileExpanded : {}),
                ...((isWideCard || isQuickWins) && !isExpanded ? { gridColumn: 'span 2' } : {}),
                borderColor: isExpanded ? config.accentColor : isLastOpened ? config.accentColor : '#e2e8f0',
                boxShadow: isExpanded 
                  ? '0 24px 50px rgba(15,23,42,0.2)' 
                  : isLastOpened 
                    ? '0 6px 20px rgba(15,23,42,0.15)' 
                    : styles.tile.boxShadow,
              }}
            >
              {/* Summary View - Always visible */}
              <div style={styles.tileHeader}>
                <div>
                  {isQuickWins ? (
                    <div style={styles.quickWinsHeader}>
                      <span className="material-symbols-outlined" style={styles.quickWinsIcon}>bolt</span>
                      <h3 style={styles.tileTitle}>{config.title}</h3>
                      {quickWinsTasks.length > 0 && (
                        <span style={styles.quickWinsBadge}>
                          {quickWinsTasks.length} fast resolution{quickWinsTasks.length !== 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  ) : (
                    <h3 style={styles.tileTitle}>{config.title}</h3>
                  )}
                </div>
                <div style={styles.tileMeta}>
                  {!isQuickWins && <span style={styles.countBadge}>{queueTasks.length}</span>}
                  <button
                    style={{
                      ...styles.expandButton,
                      backgroundColor: isExpanded ? config.accentColor : '#fff',
                      color: isExpanded ? '#fff' : '#0f172a',
                      transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                    }}
                    onClick={() => handleExpand(config.id)}
                    title={isExpanded ? 'Collapse' : 'Expand in place'}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                      {isExpanded ? 'close_fullscreen' : 'open_in_full'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Collapsed Preview */}
              {!isExpanded && (
                <div className="summary-view" style={styles.summaryView}>
                  {isQuickWins && quickWinsTasks.length > 0 ? (
                    <div style={styles.quickWinsGrid}>
                      {quickWinsTasks.map((task) => {
                        // Determine keyword based on task content
                        const getKeyword = (task: Task): string => {
                          const title = task.title.toLowerCase();
                          if (title.includes('password') || title.includes('reset')) return 'Password reset';
                          if (title.includes('profile') || title.includes('update')) return 'Profile update';
                          if (title.includes('license') || title.includes('software')) return 'Routine approval';
                          if (title.includes('printer') || title.includes('connectivity')) return 'Known issue patch';
                          if (title.includes('access') || title.includes('dashboard')) return 'Access request';
                          return 'Quick resolution';
                        };

                        const getAdditionalInfo = (task: Task): string => {
                          const title = task.title.toLowerCase();
                          if (title.includes('password') || title.includes('reset')) return 'Auto-remediation available';
                          if (title.includes('profile') || title.includes('update')) return 'Two-click resolution';
                          if (title.includes('license') || title.includes('software')) return 'Auto-approve eligible';
                          if (title.includes('printer') || title.includes('connectivity')) return 'Knowledge-confirmed fix';
                          return 'AI-ready resolution';
                        };

                        const getResolutionTime = (task: Task): string => {
                          const autonomy = task.autonomyLevel ?? 0;
                          if (autonomy >= 4) return '< 1 min';
                          if (autonomy >= 3) return '< 2 min';
                          return '< 3 min';
                        };

                        const keyword = getKeyword(task);
                        const additionalInfo = getAdditionalInfo(task);
                        const resolutionTime = getResolutionTime(task);

                        return (
                          <div key={task.id} style={styles.quickWinCard}>
                            <div style={styles.quickWinId}>{task.id}</div>
                            <div style={styles.quickWinTitle}>{task.title}</div>
                            <div style={styles.quickWinBadgeRow}>
                              <span style={styles.quickWinBadge}>{keyword}</span>
                              <span style={styles.quickWinDot}>·</span>
                              <span style={styles.quickWinTime}>{resolutionTime}</span>
                            </div>
                            <div style={styles.quickWinInfo}>{additionalInfo}</div>
                            <button 
                              style={styles.quickWinButton}
                              onClick={() => onTaskAction(task.id, 'ai')}
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: 16, marginRight: 4 }}>
                                bolt
                              </span>
                              Resolve with AI
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : previews.length > 0 ? (
                    <div style={isWideCard ? styles.detailedPreviewList : styles.previewList}>
                      {previews.map((task) => {
                        if (isWideCard) {
                          // Calculate elapsed time
                          const elapsedMs = now.getTime() - new Date(task.createdAt).getTime();
                          const elapsedHours = Math.floor(elapsedMs / (1000 * 60 * 60));
                          const elapsedMinutes = Math.floor((elapsedMs % (1000 * 60 * 60)) / (1000 * 60));
                          const elapsedText = elapsedHours > 0 
                            ? `${elapsedHours}h ${elapsedMinutes}m` 
                            : `${elapsedMinutes}m`;
                          
                          const slaPercent = task.slaPercentRemaining ?? 100;
                          const confidence = Math.round((task.aiContext?.confidence ?? 0.9) * 100);

                          return (
                            <div key={task.id} style={styles.detailedPreviewCard}>
                              <div style={styles.detailedCardHeader}>
                                <div style={styles.detailedCardLeft}>
                                  <span style={{ ...styles.priorityBadge, ...priorityStyles[task.priority] }}>
                                    {task.priority}
                                  </span>
                                  <div style={styles.taskIdRow}>
                                    <span style={styles.taskIdText}>{task.id}</span>
                                    <span style={styles.taskIdDot}></span>
                                    <span className="material-symbols-outlined" style={styles.infoIcon}>info</span>
                                  </div>
                                </div>
                                <div style={styles.confidenceBadge}>
                                  {confidence}% confidence
                                </div>
                              </div>
                              <h4 style={styles.detailedCardTitle}>{task.title}</h4>
                              <div style={styles.detailedMetrics}>
                                <div style={styles.metricItem}>
                                  <span style={styles.detailedMetricLabel}>Impact</span>
                                  <span style={styles.detailedMetricValue}>
                                    {task.affectedUsers > 0 ? `${task.affectedUsers} users` : 'Planning'}
                                  </span>
                                </div>
                                <div style={styles.metricItem}>
                                  <span style={styles.detailedMetricLabel}>Elapsed</span>
                                  <span style={styles.detailedMetricValue}>{elapsedText}</span>
                                </div>
                                <div style={styles.metricItem}>
                                  <span style={styles.detailedMetricLabel}>SLA</span>
                                  <div style={styles.slaBarContainer}>
                                    <div 
                                      style={{
                                        ...styles.slaBar,
                                        width: `${slaPercent}%`,
                                        backgroundColor: slaPercent < 50 ? '#dc2626' : '#10b981',
                                      }}
                                    />
                                    <span style={styles.slaPercent}>{slaPercent}%</span>
                                  </div>
                                </div>
                              </div>
                              <div style={styles.detailedActions}>
                                <button className="action-btn-secondary" style={styles.actionBtnSecondary}>Summarize</button>
                                <button className="action-btn-secondary" style={styles.actionBtnSecondary}>Assign</button>
                                <button className="action-btn-primary" style={styles.actionBtnPrimary}>Start Investigation</button>
                              </div>
                            </div>
                          );
                        }
                        return (
                          <div key={task.id} style={styles.previewItem}>
                            <div>
                              <strong style={styles.previewTitle}>{task.title}</strong>
                              <p style={styles.previewMeta}>
                                {task.id} · {task.queue}
                              </p>
                            </div>
                            <div style={styles.previewRight}>
                              <span style={styles.previewStatus}>{task.status}</span>
                              <span style={styles.previewSla}>{formatMinutes(task.slaMinutesRemaining)}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p style={styles.emptyPreview}>No tasks currently match this grouping.</p>
                  )}
                </div>
              )}

              {/* Expanded Detail View - Tri-pane layout */}
              {isExpanded && (
                <div className="detail-view" style={styles.detailView}>
                  <div style={styles.triPaneContainer}>
                    {/* Left Pane - Task List */}
                    <div style={styles.taskListPane}>
                      <div style={styles.taskListHeader}>
                        <h4 style={{ margin: 0, fontSize: 14 }}>Tasks</h4>
                        <div style={styles.sortToggle}>
                          <button
                            className="sort-button"
                            style={{
                              ...styles.sortButton,
                              backgroundColor: sortMode === 'priority' ? '#0b6fb4' : '#fff',
                              color: sortMode === 'priority' ? '#fff' : '#0b6fb4',
                            }}
                            onClick={() => setSortMode('priority')}
                          >
                            Priority
                          </button>
                          <button
                            className="sort-button"
                            style={{
                              ...styles.sortButton,
                              backgroundColor: sortMode === 'focus' ? '#0b6fb4' : '#fff',
                              color: sortMode === 'focus' ? '#fff' : '#0b6fb4',
                            }}
                            onClick={() => setSortMode('focus')}
                          >
                            Focus
                          </button>
                        </div>
                      </div>
                      <div style={styles.taskListScroll}>
                        {expandedQueueTasks.map((task) => (
                          <div
                            key={task.id}
                            className="task-row"
                            style={{
                              ...styles.taskRow,
                              borderColor: selectedTaskId === task.id ? '#1f6feb' : 'transparent',
                              backgroundColor: selectedTaskId === task.id ? '#eff6ff' : '#fff',
                            }}
                            onClick={() => setSelectedTaskId(task.id)}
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
                                L{task.autonomyLevel}
                              </span>
                            </div>
                            <h5 style={styles.taskTitle}>{task.title}</h5>
                            <p style={styles.taskDescription}>{task.shortDescription}</p>
                            <div style={styles.taskMetaRow}>
                              <span style={styles.focusScore}>Focus {Math.round(task.focusScore)}</span>
                              <span style={styles.slaText}>{formatMinutes(task.slaMinutesRemaining)}</span>
                            </div>
                          </div>
                        ))}
                        {!expandedQueueTasks.length && (
                          <p style={styles.emptyState}>No tasks match the current filters.</p>
                        )}
                      </div>
                    </div>

                    {/* Center Pane - Task Details */}
                    <div style={styles.detailsPane}>
                      {selectedTask ? (
                        <>
                          <div style={styles.detailsHeader}>
                            <h4 style={{ margin: 0 }}>Details</h4>
                            <span style={styles.taskId}>{selectedTask.id}</span>
                          </div>
                          <h3 style={{ margin: '8px 0' }}>{selectedTask.title}</h3>
                          <p style={{ color: '#475467', marginBottom: 16, fontSize: 14 }}>{selectedTask.shortDescription}</p>
                          <div style={styles.detailsScrollContent}>
                            <div style={styles.detailsGrid}>
                              <div>
                                <label style={styles.detailLabel}>Priority</label>
                                <p style={styles.detailValue}>{selectedTask.priority}</p>
                              </div>
                              <div>
                                <label style={styles.detailLabel}>Autonomy</label>
                                <p style={styles.detailValue}>L{selectedTask.autonomyLevel} · {autonomyMeta[selectedTask.autonomyLevel].label}</p>
                              </div>
                              <div>
                                <label style={styles.detailLabel}>Queue</label>
                                <p style={styles.detailValue}>{selectedTask.queue}</p>
                              </div>
                              <div>
                                <label style={styles.detailLabel}>Status</label>
                                <p style={styles.detailValue}>{selectedTask.status}</p>
                              </div>
                              <div>
                                <label style={styles.detailLabel}>SLA</label>
                                <p style={styles.detailValue}>{formatMinutes(selectedTask.slaMinutesRemaining)}</p>
                              </div>
                              <div>
                                <label style={styles.detailLabel}>Updated</label>
                                <p style={styles.detailValue}>{new Date(selectedTask.updatedAt).toLocaleDateString()}</p>
                              </div>
                            </div>
                            <div style={styles.autonomyPanel}>
                              <strong>Autonomy Panel</strong>
                              <p style={{ margin: '6px 0', color: '#1f2933', fontSize: 13 }}>{autonomyMeta[selectedTask.autonomyLevel].description}</p>
                            </div>
                          </div>
                          <div style={styles.actionButtons}>
                            <button
                              className="action-button"
                              onClick={() => onTaskAction(selectedTask.id, 'ai')}
                              style={{ ...styles.actionButton, borderColor: '#0e7490', color: '#0e7490' }}
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>smart_toy</span>
                              Apply AI
                            </button>
                            <button
                              className="action-button"
                              onClick={() => onTaskAction(selectedTask.id, 'escalate')}
                              style={{ ...styles.actionButton, borderColor: '#b45309', color: '#b45309' }}
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>arrow_upward</span>
                              Escalate
                            </button>
                            <button
                              className="action-button"
                              onClick={() => onTaskAction(selectedTask.id, 'resolve')}
                              style={{ ...styles.actionButton, borderColor: '#15803d', color: '#15803d' }}
                            >
                              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>check_circle</span>
                              Resolve
                            </button>
                          </div>
                        </>
                      ) : (
                        <p style={styles.emptyState}>Select a task to view details.</p>
                      )}
                    </div>

                    {/* Right Pane - Activity Stream */}
                    <div style={styles.activityPane}>
                      <div style={styles.activityHeader}>
                        <h4 style={{ margin: 0, fontSize: 14 }}>Activity</h4>
                        <button
                          style={styles.activityToggle}
                          onClick={() => setIsActivityOpen(!isActivityOpen)}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                            {isActivityOpen ? 'chevron_right' : 'chevron_left'}
                          </span>
                        </button>
                      </div>
                      {isActivityOpen && selectedTask && (
                        <>
                          <div style={styles.activityFeed}>
                            {(activityByTask[selectedTask.id] || [])
                              .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                              .map((activity) => (
                                <div key={activity.id} style={styles.activityCard}>
                                  <div
                                    style={{
                                      ...styles.activityIcon,
                                      backgroundColor: actorBackgrounds[activity.actorType],
                                    }}
                                  >
                                    <span className="material-symbols-outlined" style={{ fontSize: 16 }}>
                                      {actorIcons[activity.actorType]}
                                    </span>
                                  </div>
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={styles.activityTitleRow}>
                                      <strong style={{ fontSize: 12 }}>{activity.actorName}</strong>
                                      <span style={{ color: '#475467', fontSize: 10 }}>
                                        {new Date(activity.timestamp).toLocaleTimeString()}
                                      </span>
                                    </div>
                                    <p style={{ margin: '2px 0', color: '#1f2933', fontSize: 12 }}>{activity.message}</p>
                                    <span style={styles.activityBadge}>{actorBadges[activity.actorType]}</span>
                                  </div>
                                </div>
                              ))}
                            {!(activityByTask[selectedTask.id] || []).length && (
                              <p style={{ ...styles.emptyState, fontSize: 12 }}>No activity yet.</p>
                            )}
                          </div>
                          <div style={styles.noteInputWrapper}>
                            <input
                              type="text"
                              placeholder="Add note…"
                              value={noteText}
                              onChange={(e) => setNoteText(e.target.value)}
                              style={styles.noteInput}
                            />
                            <button
                              onClick={handleAddNote}
                              style={styles.addNoteButton}
                              disabled={!noteText.trim()}
                            >
                              Add
                            </button>
                          </div>
                        </>
                      )}
                      {isActivityOpen && !selectedTask && (
                        <p style={{ ...styles.emptyState, fontSize: 12 }}>Select a task to view activity.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
};

const globalStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,400,0,0');
  
  * {
    box-sizing: border-box;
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
  }

  .queue-tile {
    transition: all 0.5s cubic-bezier(0.4, 0, 0.2, 1);
  }

  .queue-tile.expanded {
    grid-column: 1 / -1 !important;
  }

  .summary-view {
    transition: opacity 0.3s ease;
  }

  .detail-view {
    animation: fadeIn 0.4s ease 0.1s forwards;
    opacity: 0;
  }

  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
  }

  .task-row:hover {
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.1);
    transform: translateY(-1px);
  }

  .sort-button:hover,
  .action-button:hover {
    filter: brightness(0.95);
  }

  .action-btn-secondary:hover {
    background-color: #f1f5f9;
    border-color: #94a3b8;
  }

  .action-btn-primary:hover {
    background-color: #059669;
    transform: translateY(-1px);
    box-shadow: 0 2px 4px rgba(16, 185, 129, 0.3);
  }

  .quickWinButton:hover {
    background-color: #059669;
    transform: translateY(-1px);
    box-shadow: 0 2px 4px rgba(16, 185, 129, 0.3);
  }

  button:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`;

const styles: Record<string, React.CSSProperties> = {
  shell: {
    padding: '32px 40px 80px',
    background: 'unset',
    backgroundImage: 'none',
    minHeight: '100vh',
    color: '#0f172a',
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
  },
  hero: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 24,
    marginBottom: 24,
    flexWrap: 'wrap',
  },
  overline: {
    textTransform: 'uppercase',
    letterSpacing: 2,
    fontSize: 12,
    color: '#041527',
    margin: 0,
  },
  title: {
    margin: '8px 0 4px',
    fontSize: 32,
  },
  subtitle: {
    margin: 0,
    color: '#475467',
    maxWidth: 520,
  },
  heroMetrics: {
    display: 'flex',
    gap: 16,
    alignItems: 'flex-start',
  },
  metricLabel: {
    fontSize: 12,
    textTransform: 'uppercase',
    color: '#475467',
  },
  metricValue: {
    display: 'block',
    fontSize: 28,
  },
  signalRow: {
    display: 'flex',
    gap: 12,
    flexWrap: 'wrap',
    marginBottom: 24,
  },
  signalCard: {
    borderRadius: 12,
    padding: '12px 16px',
    border: '1px solid',
    minWidth: 220,
    display: 'flex',
    justifyContent: 'space-between',
    gap: 12,
  },
  signalMessage: {
    margin: '4px 0 0',
    fontSize: 13,
  },
  dismissButton: {
    border: 'none',
    background: 'transparent',
    color: 'inherit',
    fontSize: 16,
    cursor: 'pointer',
  },
  tilesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gridAutoRows: 'min-content',
    gridAutoFlow: 'dense',
    gap: 20,
    alignItems: 'start',
  },
  tile: {
    borderRadius: 16,
    backgroundColor: '#fff',
    color: '#0f172a',
    padding: 20,
    border: '2px solid #e2e8f0',
    boxShadow: '0 12px 30px rgba(2,6,23,0.1)',
    display: 'flex',
    flexDirection: 'column',
    minHeight: 240,
    cursor: 'default',
  },
  tileExpanded: {
    height: 'max(90vh, 600px)',
    maxHeight: 'max(90vh, 600px)',
    padding: 24,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  tileHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  tileSubtitle: {
    margin: 0,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontWeight: 600,
    paddingTop: 8,
    paddingBottom: 8,
    borderStyle: 'none',
    borderWidth: 0,
    borderColor: 'rgba(0, 0, 0, 0)',
    borderImage: 'none',
  },
  tileTitle: {
    margin: '4px 0 0',
  },
  tileMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  countBadge: {
    padding: '4px 10px',
    borderRadius: 12,
    backgroundColor: '#e2e8f0',
    color: '#475467',
    fontWeight: 700,
  },
  expandButton: {
    border: '1px solid #cbd5f5',
    borderRadius: 10,
    background: '#fff',
    cursor: 'pointer',
    width: 36,
    height: 36,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'all 0.3s ease',
  },
  summaryView: {
    flex: 1,
  },
  previewList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    marginTop: 8,
  },
  previewItem: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 8,
    borderBottom: '1px solid #e2e8f0',
  },
  previewTitle: {
    margin: 0,
    fontSize: 15,
  },
  previewMeta: {
    margin: '4px 0 0',
    fontSize: 12,
    color: '#475467',
  },
  previewRight: {
    textAlign: 'right',
    fontSize: 12,
    color: '#475467',
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  previewStatus: {
    fontWeight: 600,
    color: '#0f172a',
  },
  previewSla: {
    fontSize: 11,
  },
  emptyPreview: {
    marginTop: 'auto',
    color: '#94a3b8',
    fontStyle: 'italic',
  },
  // Detailed preview styles for wide cards
  detailedPreviewList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    marginTop: 8,
  },
  detailedPreviewCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 16,
    border: '1px solid #e2e8f0',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    width: '100%',
  },
  detailedCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  detailedCardLeft: {
    display: 'flex',
    flexDirection: 'row',
    gap: 8,
  },
  taskIdRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  taskIdText: {
    fontSize: 12,
    fontWeight: 500,
    color: '#0f172a',
  },
  taskIdDot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
    backgroundColor: '#10b981',
  },
  infoIcon: {
    fontSize: 14,
    color: '#64748b',
    cursor: 'pointer',
  },
  confidenceBadge: {
    backgroundColor: '#dcfce7',
    color: '#15803d',
    padding: '4px 10px',
    borderRadius: 12,
    fontSize: 11,
    fontWeight: 600,
  },
  detailedCardTitle: {
    margin: 0,
    fontSize: 15,
    fontWeight: 600,
    color: '#0f172a',
    lineHeight: 1.4,
  },
  detailedMetrics: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  metricItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailedMetricLabel: {
    fontSize: 11,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  detailedMetricValue: {
    fontSize: 12,
    fontWeight: 600,
    color: '#0f172a',
  },
  slaBarContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    maxWidth: 120,
  },
  slaBar: {
    height: 6,
    borderRadius: 3,
    flex: 1,
    minWidth: 40,
  },
  slaPercent: {
    fontSize: 11,
    fontWeight: 600,
    color: '#0f172a',
    minWidth: 35,
    textAlign: 'right',
  },
  detailedActions: {
    display: 'flex',
    gap: 8,
    marginTop: 4,
  },
  actionBtnSecondary: {
    padding: '6px 12px',
    borderRadius: 6,
    border: '1px solid #cbd5e1',
    backgroundColor: '#fff',
    color: '#0f172a',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  actionBtnPrimary: {
    padding: '6px 16px',
    borderRadius: 6,
    border: 'none',
    backgroundColor: '#10b981',
    color: '#fff',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    marginLeft: 'auto',
  },
  emptyState: {
    color: '#94a3b8',
    padding: 16,
  },
  // Expanded view styles
  detailView: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
    maxHeight: '100%',
    marginTop: 12,
    overflow: 'hidden',
  },
  triPaneContainer: {
    display: 'grid',
    gridTemplateColumns: '280px 1fr 260px',
    gap: 16,
    flex: 1,
    minHeight: 0,
    maxHeight: '100%',
    overflow: 'hidden',
  },
  // Task List Pane
  taskListPane: {
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    overflow: 'hidden',
    minHeight: 0,
    maxHeight: '100%',
  },
  taskListHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sortToggle: {
    display: 'flex',
    gap: 4,
  },
  sortButton: {
    border: '1px solid #94a3b8',
    borderRadius: 6,
    padding: '4px 8px',
    cursor: 'pointer',
    fontWeight: 600,
    backgroundColor: '#fff',
    fontSize: 11,
  },
  taskListScroll: {
    flex: 1,
    overflowY: 'auto',
    paddingRight: 4,
  },
  taskRow: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.06)',
    cursor: 'pointer',
    border: '2px solid transparent',
    transition: 'all 0.2s ease',
  },
  taskTopRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  priorityBadge: {
    borderRadius: 999,
    padding: '2px 8px',
    fontSize: 10,
    fontWeight: 600,
    color: '#fff',
  },
  autonomyPill: {
    borderRadius: 999,
    padding: '2px 8px',
    fontSize: 10,
    fontWeight: 600,
    border: '1px solid transparent',
  },
  taskTitle: {
    margin: '0 0 4px',
    fontSize: 13,
    fontWeight: 600,
  },
  taskDescription: {
    margin: 0,
    color: '#475467',
    fontSize: 11,
    lineHeight: 1.3,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
  },
  taskMetaRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    fontSize: 11,
  },
  focusScore: {
    fontWeight: 600,
    color: '#0b6fb4',
  },
  slaText: {
    color: '#475467',
  },
  // Details Pane
  detailsPane: {
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    border: '1px solid #e2e8f0',
    overflow: 'hidden',
    minHeight: 0,
    maxHeight: '100%',
  },
  detailsScrollContent: {
    flex: 1,
    overflowY: 'auto',
    minHeight: 0,
    paddingRight: 4,
  },
  detailsHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  taskId: {
    fontSize: 12,
    color: '#475467',
    backgroundColor: '#f1f5f9',
    padding: '2px 8px',
    borderRadius: 4,
  },
  detailsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 12,
    marginBottom: 16,
  },
  detailLabel: {
    fontSize: 10,
    textTransform: 'uppercase',
    color: '#475467',
    letterSpacing: 0.5,
  },
  detailValue: {
    margin: '4px 0 0',
    fontSize: 13,
    fontWeight: 500,
  },
  autonomyPanel: {
    backgroundColor: '#e0f2fe',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    border: '1px solid #bae6fd',
  },
  actionButtons: {
    display: 'flex',
    gap: 8,
    marginTop: 'auto',
  },
  actionButton: {
    flex: 1,
    borderRadius: 8,
    padding: '10px 12px',
    fontWeight: 600,
    cursor: 'pointer',
    border: '1px solid',
    backgroundColor: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    fontSize: 12,
    transition: 'all 0.2s ease',
  },
  // Activity Pane
  activityPane: {
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    overflow: 'hidden',
    minHeight: 0,
    maxHeight: '100%',
  },
  activityHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  activityToggle: {
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    padding: 4,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityFeed: {
    flex: 1,
    overflowY: 'auto',
    paddingRight: 4,
  },
  activityCard: {
    display: 'flex',
    gap: 8,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    border: '1px solid #e2e8f0',
  },
  activityIcon: {
    width: 28,
    height: 28,
    borderRadius: 6,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  activityTitleRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  activityBadge: {
    display: 'inline-block',
    marginTop: 4,
    padding: '1px 6px',
    borderRadius: 4,
    backgroundColor: '#f1f5f9',
    color: '#475467',
    fontSize: 10,
    fontWeight: 500,
  },
  noteInputWrapper: {
    display: 'flex',
    gap: 6,
    marginTop: 8,
  },
  noteInput: {
    flex: 1,
    borderRadius: 6,
    border: '1px solid #cbd5f5',
    padding: '8px 10px',
    backgroundColor: '#fff',
    fontSize: 12,
  },
  addNoteButton: {
    border: 'none',
    borderRadius: 6,
    backgroundColor: '#0b6fb4',
    color: '#fff',
    padding: '0 12px',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: 12,
  },
  // Quick Wins styles
  quickWinsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: 12,
    marginTop: 8,
    padding: 12,
    borderRadius: 12,
    border: '1px solid #dcfce7',
    backgroundColor: '#f0fdf4',
  },
  quickWinCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    border: '1px solid #e2e8f0',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    position: 'relative',
  },
  quickWinId: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: 500,
  },
  quickWinTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: '#0f172a',
    lineHeight: 1.4,
  },
  quickWinBadgeRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  quickWinBadge: {
    backgroundColor: '#dcfce7',
    color: '#15803d',
    padding: '4px 10px',
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 600,
  },
  quickWinDot: {
    color: '#64748b',
    fontSize: 12,
  },
  quickWinTime: {
    color: '#15803d',
    fontSize: 11,
    fontWeight: 600,
  },
  quickWinInfo: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
  },
  quickWinButton: {
    marginTop: 'auto',
    backgroundColor: '#10b981',
    color: '#fff',
    border: 'none',
    borderRadius: 8,
    padding: '8px 12px',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    transition: 'all 0.2s ease',
  },
  quickWinsHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  quickWinsIcon: {
    fontSize: 20,
    color: '#10b981',
  },
  quickWinsBadge: {
    backgroundColor: '#dcfce7',
    color: '#15803d',
    padding: '4px 10px',
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 600,
  },
};

export default DashboardView;
