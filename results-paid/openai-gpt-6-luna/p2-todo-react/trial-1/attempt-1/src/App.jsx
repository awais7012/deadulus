import { useEffect, useMemo, useState } from 'react';
import './App.css';

const STORAGE_KEY = 'daylight-tasks';

function Icon({ name, size = 18 }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  };

  const icons = {
    inbox: <><path d="M4 4.8h16l1.3 10.4a2 2 0 0 1-2 2.3H4.7a2 2 0 0 1-2-2.3L4 4.8Z" /><path d="M3.2 13h4.4l1.6 2.1h5.6l1.6-2.1h4.4" /></>,
    today: <><rect x="3.5" y="5" width="17" height="16" rx="2" /><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01" /></>,
    upcoming: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.2 2" /></>,
    completed: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.2 4.2" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    calendar: <><rect x="3.5" y="5" width="17" height="16" rx="2" /><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17" /></>,
    edit: <><path d="m14.5 5.5 4 4M4 20l4.2-.9L19 8.3a2.1 2.1 0 0 0-3-3L5.2 16.1 4 20Z" /></>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6M5.5 7l.8 13h11.4l.8-13M9 7V4h6v3" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      {...common}
    >
      {icons[name] || icons.spark}
    </svg>
  );
}

function readTasks() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  if (!value) return '';
  return new Date(`${value}T00:00:00`).toLocaleDateString('en', {
    month: 'short',
    day: 'numeric',
  });
}

function getDateLabel(value) {
  if (!value) return '';
  const today = dateKey();
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = dateKey(tomorrowDate);

  if (value === today) return 'Today';
  if (value === tomorrow) return 'Tomorrow';
  return formatDate(value);
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
}

function App() {
  const [tasks, setTasks] = useState(readTasks);
  const [view, setView] = useState('all');
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState('medium');
  const [editingTask, setEditingTask] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // The app remains usable if storage is unavailable.
    }
  }, [tasks]);

  useEffect(() => {
    if (!editingTask) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setEditingTask(null);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingTask]);

  const today = dateKey();
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = dateKey(tomorrowDate);

  const counts = useMemo(() => {
    const open = tasks.filter((task) => !task.completed);
    return {
      all: tasks.length,
      today: tasks.filter((task) => task.dueDate === today).length,
      upcoming: open.filter((task) => task.dueDate && task.dueDate > today).length,
      completed: tasks.filter((task) => task.completed).length,
      remaining: open.length,
      overdue: open.filter((task) => task.dueDate && task.dueDate < today).length,
    };
  }, [tasks, today]);

  const visibleTasks = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return tasks
      .filter((task) => {
        if (view === 'today' && task.dueDate !== today) return false;
        if (view === 'upcoming' && (!task.dueDate || task.dueDate <= today || task.completed)) return false;
        if (view === 'completed' && !task.completed) return false;

        return (
          !normalizedSearch ||
          task.title.toLowerCase().includes(normalizedSearch) ||
          (task.description || '').toLowerCase().includes(normalizedSearch)
        );
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
  }, [tasks, view, search, today]);

  const addTask = (event) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    setTasks((current) => [
      {
        id: makeId(),
        title: cleanTitle,
        description: description.trim(),
        dueDate,
        priority,
        completed: false,
        createdAt: Date.now(),
      },
      ...current,
    ]);
    setTitle('');
    setDescription('');
    setDueDate('');
    setPriority('medium');
  };

  const toggleTask = (id) => {
    setTasks((current) =>
      current.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      ),
    );
  };

  const deleteTask = (id) => {
    setTasks((current) => current.filter((task) => task.id !== id));
    if (editingTask?.id === id) setEditingTask(null);
  };

  const saveEdit = (event) => {
    event.preventDefault();
    if (!editingTask?.title.trim()) return;

    setTasks((current) =>
      current.map((task) =>
        task.id === editingTask.id
          ? {
              ...task,
              title: editingTask.title.trim(),
              description: editingTask.description.trim(),
              dueDate: editingTask.dueDate,
              priority: editingTask.priority,
            }
          : task,
      ),
    );
    setEditingTask(null);
  };

  const views = [
    { id: 'all', label: 'All tasks', icon: 'inbox', count: counts.all },
    { id: 'today', label: 'Today', icon: 'today', count: counts.today },
    { id: 'upcoming', label: 'Upcoming', icon: 'upcoming', count: counts.upcoming },
    { id: 'completed', label: 'Completed', icon: 'completed', count: counts.completed },
  ];

  const viewTitles = {
    all: 'All tasks',
    today: 'Today',
    upcoming: 'Coming up',
    completed: 'Completed',
  };

  const formattedToday = new Date().toLocaleDateString('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#home" aria-label="Daylight home">
          <span className="brand-mark"><Icon name="spark" size={21} /></span>
          <span>daylight<span className="brand-period">.</span></span>
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Task views">
          {views.map((item) => (
            <button
              className={`nav-item ${view === item.id ? 'is-active' : ''}`}
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
            >
              <span className="nav-item-icon"><Icon name={item.icon} size={18} /></span>
              <span>{item.label}</span>
              <span className="nav-count">{item.count}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="note-icon"><Icon name="spark" size={18} /></span>
            <p>A little progress each day adds up to big results.</p>
          </div>
          <div className="profile">
            <div className="profile-avatar">Y</div>
            <div className="profile-copy">
              <strong>Your space</strong>
              <span>Personal workspace</span>
            </div>
            <span className="profile-dot" />
          </div>
        </div>
      </aside>

      <main className="main-content" id="home">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{viewTitles[view]}</strong></div>
          <div className="topbar-date"><span className="date-indicator" /> {formattedToday}</div>
        </header>

        <div className="page-content">
          <section className="welcome-row">
            <div>
              <p className="eyebrow">YOUR DAY, YOUR WAY</p>
              <h1>{view === 'all' ? 'Make room for what matters.' : viewTitles[view]}</h1>
              <p className="welcome-subtitle">
                {view === 'all'
                  ? 'A clear mind starts with a clear plan.'
                  : view === 'today'
                    ? 'Here’s what you have on your plate today.'
                    : view === 'upcoming'
                      ? 'A little preparation goes a long way.'
                      : 'Look at everything you’ve accomplished.'}
              </p>
            </div>
            <div className="welcome-art" aria-hidden="true">
              <div className="art-sun" />
              <div className="art-hill art-hill-back" />
              <div className="art-hill art-hill-front" />
              <span className="art-star art-star-one">✦</span>
              <span className="art-star art-star-two">✧</span>
            </div>
          </section>

          <section className="stats-grid" aria-label="Task overview">
            <article className="stat-card">
              <span className="stat-icon stat-icon-lavender"><Icon name="inbox" size={18} /></span>
              <div><span className="stat-label">Total tasks</span><strong>{counts.all}</strong></div>
              <span className="stat-caption">in your list</span>
            </article>
            <article className="stat-card">
              <span className="stat-icon stat-icon-peach"><Icon name="today" size={18} /></span>
              <div><span className="stat-label">To do</span><strong>{counts.remaining}</strong></div>
              <span className="stat-caption">still in progress</span>
            </article>
            <article className="stat-card">
              <span className="stat-icon stat-icon-mint"><Icon name="completed" size={18} /></span>
              <div><span className="stat-label">Completed</span><strong>{counts.completed}</strong></div>
              <span className="stat-caption">look at you go</span>
            </article>
            <article className="stat-card">
              <span className="stat-icon stat-icon-rose"><Icon name="calendar" size={18} /></span>
              <div><span className="stat-label">Overdue</span><strong>{counts.overdue}</strong></div>
              <span className="stat-caption">ready for a reset</span>
            </article>
          </section>

          <section className="task-section">
            <div className="section-heading">
              <div>
                <h2>{viewTitles[view]} <span className="heading-count">{visibleTasks.length}</span></h2>
                <p>Keep your focus on one thing at a time.</p>
              </div>
              <label className="search-box">
                <Icon name="search" size={18} />
                <input
                  type="search"
                  placeholder="Search tasks"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search tasks"
                />
                {search && (
                  <button type="button" className="search-clear" onClick={() => setSearch('')} aria-label="Clear search">
                    <Icon name="close" size={15} />
                  </button>
                )}
              </label>
            </div>

            <form className="composer" onSubmit={addTask}>
              <div className="composer-title-row">
                <span className="composer-plus"><Icon name="plus" size={20} /></span>
                <input
                  className="task-title-input"
                  type="text"
                  placeholder="What needs to get done?"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  aria-label="Task title"
                  required
                  maxLength={120}
                />
                <button className="add-button" type="submit" disabled={!title.trim()}>
                  Add task <Icon name="arrow" size={16} />
                </button>
              </div>
              <div className="composer-options">
                <input
                  className="description-input"
                  type="text"
                  placeholder="Add a note (optional)"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  aria-label="Task note"
                  maxLength={240}
                />
                <div className="composer-controls">
                  <label className="control-select date-control">
                    <Icon name="calendar" size={15} />
                    <span className="sr-only">Due date</span>
                    <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
                  </label>
                  <label className="control-select priority-control">
                    <span className={`priority-dot ${priority}`} />
                    <span className="sr-only">Priority</span>
                    <select value={priority} onChange={(event) => setPriority(event.target.value)}>
                      <option value="low">Low priority</option>
                      <option value="medium">Medium priority</option>
                      <option value="high">High priority</option>
                    </select>
                  </label>
                </div>
              </div>
            </form>

            {visibleTasks.length > 0 ? (
              <div className="task-list">
                {visibleTasks.map((task) => {
                  const overdue = !task.completed && task.dueDate && task.dueDate < today;
                  return (
                    <article className={`task-card ${task.completed ? 'task-completed' : ''}`} key={task.id}>
                      <button
                        type="button"
                        className={`task-check ${task.completed ? 'checked' : ''}`}
                        onClick={() => toggleTask(task.id)}
                        aria-label={task.completed ? `Mark ${task.title} as incomplete` : `Complete ${task.title}`}
                      >
                        {task.completed && <Icon name="completed" size={16} />}
                      </button>

                      <div className="task-main">
                        <div className="task-title-line">
                          <h3>{task.title}</h3>
                          <span className={`priority-tag ${task.priority}`}>
                            <span className={`priority-dot ${task.priority}`} />
                            {task.priority}
                          </span>
                        </div>
                        {task.description && <p className="task-description">{task.description}</p>}
                        {task.dueDate && (
                          <span className={`task-due ${overdue ? 'is-overdue' : ''}`}>
                            <Icon name="calendar" size={14} />
                            {overdue ? 'Overdue' : getDateLabel(task.dueDate)}
                          </span>
                        )}
                      </div>

                      <div className="task-actions">
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => setEditingTask({ ...task })}
                          aria-label={`Edit ${task.title}`}
                          title="Edit task"
                        >
                          <Icon name="edit" size={17} />
                        </button>
                        <button
                          type="button"
                          className="icon-button delete-button"
                          onClick={() => deleteTask(task.id)}
                          aria-label={`Delete ${task.title}`}
                          title="Delete task"
                        >
                          <Icon name="trash" size={17} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-illustration">
                  <span className="empty-sun" />
                  <span className="empty-check"><Icon name="completed" size={23} /></span>
                </div>
                <h3>{search ? 'No matches found' : view === 'completed' ? 'Nothing checked off just yet' : 'A fresh start'}</h3>
                <p>
                  {search
                    ? 'Try another search term, or clear your search.'
                    : view === 'completed'
                      ? 'Finished tasks will show up here. You’ve got this!'
                      : view === 'today'
                        ? 'No tasks due today. Enjoy the breathing room.'
                        : view === 'upcoming'
                          ? 'No upcoming tasks. Add one whenever you’re ready.'
                          : 'Add your first task above and take it from there.'}
                </p>
                {search && <button className="text-button" type="button" onClick={() => setSearch('')}>Clear search</button>}
              </div>
            )}
          </section>

          <footer className="page-footer">
            <span><Icon name="spark" size={15} /> Small steps still move you forward.</span>
            <span>{counts.remaining} {counts.remaining === 1 ? 'task' : 'tasks'} left to do</span>
          </footer>
        </div>
      </main>

      {editingTask && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setEditingTask(null);
        }}>
          <form className="edit-modal" onSubmit={saveEdit} aria-label="Edit task">
            <div className="modal-heading">
              <div>
                <p className="eyebrow">MAKE IT YOURS</p>
                <h2>Edit task</h2>
              </div>
              <button type="button" className="icon-button modal-close" onClick={() => setEditingTask(null)} aria-label="Close edit dialog">
                <Icon name="close" size={19} />
              </button>
            </div>

            <label className="form-field">
              <span>Task name</span>
              <input
                autoFocus
                type="text"
                value={editingTask.title}
                onChange={(event) => setEditingTask({ ...editingTask, title: event.target.value })}
                maxLength={120}
                required
              />
            </label>
            <label className="form-field">
              <span>Note <small>Optional</small></span>
              <textarea
                rows="3"
                value={editingTask.description}
                onChange={(event) => setEditingTask({ ...editingTask, description: event.target.value })}
                maxLength={240}
                placeholder="Add a little context..."
              />
            </label>
            <div className="form-field-row">
              <label className="form-field">
                <span>Due date</span>
                <input
                  type="date"
                  value={editingTask.dueDate}
                  onChange={(event) => setEditingTask({ ...editingTask, dueDate: event.target.value })}
                />
              </label>
              <label className="form-field">
                <span>Priority</span>
                <select
                  value={editingTask.priority}
                  onChange={(event) => setEditingTask({ ...editingTask, priority: event.target.value })}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="cancel-button" onClick={() => setEditingTask(null)}>Cancel</button>
              <button type="submit" className="add-button" disabled={!editingTask.title.trim()}>Save changes <Icon name="arrow" size={16} /></button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default App;
