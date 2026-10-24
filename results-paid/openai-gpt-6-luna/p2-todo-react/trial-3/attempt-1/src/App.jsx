import { useEffect, useMemo, useState } from "react";
import "./index.css";

const STORAGE_KEY = "daymark-todos";

const todayString = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60 * 1000)
    .toISOString()
    .slice(0, 10);
};

const icons = {
  check: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m5 12 4 4L19 6" />
    </svg>
  ),
  plus: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  search: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 4 4" />
    </svg>
  ),
  calendar: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
      <path d="M7.5 3v4M16.5 3v4M3.5 10h17" />
    </svg>
  ),
  edit: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m14 5 5 5M4 20l4.2-.9L19 8.3a2.1 2.1 0 0 0-3-3L5.2 16.1 4 20Z" />
    </svg>
  ),
  trash: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 14h11l1-14M9 7V4h6v3" />
    </svg>
  ),
  close: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  ),
};

function Icon({ name, className = "" }) {
  return (
    <span className={`icon ${className}`} aria-hidden="true">
      {icons[name]}
    </span>
  );
}

function readTasks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function formatDate(dateString) {
  if (!dateString) return "";
  const [year, month, day] = dateString.split("-").map(Number);
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(year, month - 1, day));
}

function App() {
  const [tasks, setTasks] = useState(readTasks);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("medium");
  const [editingTask, setEditingTask] = useState(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // The app remains usable if local storage is unavailable.
    }
  }, [tasks]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(""), 2600);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    if (!editingTask) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setEditingTask(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editingTask]);

  const completedCount = tasks.filter((task) => task.completed).length;
  const activeCount = tasks.length - completedCount;
  const today = todayString();

  const visibleTasks = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return tasks
      .filter((task) => {
        if (filter === "active" && task.completed) return false;
        if (filter === "completed" && !task.completed) return false;

        return (
          !normalizedSearch ||
          task.title.toLowerCase().includes(normalizedSearch)
        );
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return b.createdAt - a.createdAt;
      });
  }, [tasks, filter, search]);

  const addTask = (event) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    setTasks((current) => [
      {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        title: cleanTitle,
        dueDate,
        priority,
        completed: false,
        createdAt: Date.now(),
      },
      ...current,
    ]);
    setTitle("");
    setDueDate("");
    setPriority("medium");
    setNotice("Task added to your list");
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
    setNotice("Task deleted");
  };

  const openEditor = (task) => {
    setEditingTask({
      ...task,
      draftTitle: task.title,
      draftDueDate: task.dueDate || "",
      draftPriority: task.priority,
    });
  };

  const saveEdit = (event) => {
    event.preventDefault();
    const cleanTitle = editingTask.draftTitle.trim();
    if (!cleanTitle) return;

    setTasks((current) =>
      current.map((task) =>
        task.id === editingTask.id
          ? {
              ...task,
              title: cleanTitle,
              dueDate: editingTask.draftDueDate,
              priority: editingTask.draftPriority,
            }
          : task,
      ),
    );
    setEditingTask(null);
    setNotice("Changes saved");
  };

  const clearCompleted = () => {
    setTasks((current) => current.filter((task) => !task.completed));
    setNotice("Completed tasks cleared");
  };

  const dateLabel = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());

  const filters = [
    { id: "all", label: "All tasks", count: tasks.length },
    { id: "active", label: "In progress", count: activeCount },
    { id: "completed", label: "Completed", count: completedCount },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Daymark home">
          <span className="brand-mark">
            <span className="brand-mark-inner">
              <Icon name="check" />
            </span>
          </span>
          <span>daymark</span>
        </a>
        <div className="topbar-date">{dateLabel}</div>
      </header>

      <main className="page-content">
        <section className="welcome-row">
          <div>
            <p className="eyebrow">YOUR PERSONAL PLANNER</p>
            <h1>Make today count.</h1>
            <p className="welcome-copy">
              A little progress each day adds up to big results.
            </p>
          </div>
          <div className="welcome-decoration" aria-hidden="true">
            <span className="sun-ray ray-one" />
            <span className="sun-ray ray-two" />
            <span className="sun-ray ray-three" />
            <span className="sun-core">
              <Icon name="check" />
            </span>
          </div>
        </section>

        <section className="summary-grid" aria-label="Task summary">
          <div className="summary-card summary-total">
            <span className="summary-icon">
              <Icon name="calendar" />
            </span>
            <div>
              <p className="summary-label">Total tasks</p>
              <p className="summary-number">{tasks.length}</p>
            </div>
          </div>
          <div className="summary-card summary-active">
            <span className="summary-icon">
              <span className="status-dot" />
            </span>
            <div>
              <p className="summary-label">In progress</p>
              <p className="summary-number">{activeCount}</p>
            </div>
          </div>
          <div className="summary-card summary-done">
            <span className="summary-icon">
              <Icon name="check" />
            </span>
            <div>
              <p className="summary-label">Completed</p>
              <p className="summary-number">{completedCount}</p>
            </div>
          </div>
          <div className="progress-card">
            <div className="progress-copy">
              <div>
                <p className="summary-label">Daily progress</p>
                <p className="progress-caption">
                  {tasks.length === 0
                    ? "Your day is a blank canvas"
                    : completedCount === tasks.length
                      ? "Everything is taken care of!"
                      : "Keep that momentum going"}
                </p>
              </div>
              <strong>
                {tasks.length
                  ? Math.round((completedCount / tasks.length) * 100)
                  : 0}
                <span>%</span>
              </strong>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-label="Daily progress"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={
                tasks.length
                  ? Math.round((completedCount / tasks.length) * 100)
                  : 0
              }
            >
              <span
                style={{
                  width: `${
                    tasks.length
                      ? Math.round((completedCount / tasks.length) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </section>

        <section className="tasks-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">THE PLAN</p>
              <h2>Your tasks</h2>
            </div>
            {completedCount > 0 && (
              <button className="text-button clear-button" onClick={clearCompleted}>
                Clear completed
              </button>
            )}
          </div>

          <form className="task-composer" onSubmit={addTask}>
            <div className="composer-main">
              <span className="composer-plus">
                <Icon name="plus" />
              </span>
              <input
                aria-label="New task"
                placeholder="What needs to get done?"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={160}
              />
              <button className="add-button" type="submit" disabled={!title.trim()}>
                <Icon name="plus" />
                <span>Add task</span>
              </button>
            </div>
            <div className="composer-options">
              <label className="date-input-wrap">
                <Icon name="calendar" />
                <span className="sr-only">Due date</span>
                <input
                  type="date"
                  aria-label="Due date"
                  min={today}
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                />
              </label>
              <label className="priority-select-wrap">
                <span className={`priority-dot ${priority}`} />
                <span className="sr-only">Priority</span>
                <select
                  aria-label="Priority"
                  value={priority}
                  onChange={(event) => setPriority(event.target.value)}
                >
                  <option value="low">Low priority</option>
                  <option value="medium">Medium priority</option>
                  <option value="high">High priority</option>
                </select>
              </label>
              <span className="composer-hint">Press Enter to add</span>
            </div>
          </form>

          <div className="task-toolbar">
            <div className="filter-tabs" role="tablist" aria-label="Filter tasks">
              {filters.map((item) => (
                <button
                  key={item.id}
                  className={`filter-tab ${filter === item.id ? "selected" : ""}`}
                  onClick={() => setFilter(item.id)}
                  role="tab"
                  aria-selected={filter === item.id}
                >
                  {item.label}
                  <span className="filter-count">{item.count}</span>
                </button>
              ))}
            </div>
            <label className="search-box">
              <Icon name="search" />
              <span className="sr-only">Search tasks</span>
              <input
                type="search"
                placeholder="Search tasks"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </div>

          <div className="task-list" aria-live="polite">
            {visibleTasks.length > 0 ? (
              visibleTasks.map((task) => {
                const overdue =
                  !task.completed && task.dueDate && task.dueDate < today;

                return (
                  <article
                    className={`task-row ${task.completed ? "is-completed" : ""}`}
                    key={task.id}
                  >
                    <button
                      className={`task-check ${task.completed ? "checked" : ""}`}
                      onClick={() => toggleTask(task.id)}
                      aria-label={
                        task.completed
                          ? `Mark ${task.title} as not completed`
                          : `Mark ${task.title} as completed`
                      }
                      aria-pressed={task.completed}
                    >
                      {task.completed && <Icon name="check" />}
                    </button>
                    <div className="task-details">
                      <p className="task-title">{task.title}</p>
                      <div className="task-meta">
                        {task.dueDate && (
                          <span className={`task-due ${overdue ? "overdue" : ""}`}>
                            <Icon name="calendar" />
                            {overdue ? "Overdue · " : ""}
                            {formatDate(task.dueDate)}
                          </span>
                        )}
                        <span className={`priority-badge ${task.priority}`}>
                          <span className={`priority-dot ${task.priority}`} />
                          {task.priority}
                        </span>
                      </div>
                    </div>
                    <div className="task-actions">
                      <button
                        className="icon-button"
                        onClick={() => openEditor(task)}
                        aria-label={`Edit ${task.title}`}
                        title="Edit task"
                      >
                        <Icon name="edit" />
                      </button>
                      <button
                        className="icon-button delete-action"
                        onClick={() => deleteTask(task.id)}
                        aria-label={`Delete ${task.title}`}
                        title="Delete task"
                      >
                        <Icon name="trash" />
                      </button>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="empty-state">
                <div className="empty-illustration">
                  <span className="empty-check">
                    <Icon name="check" />
                  </span>
                  <span className="empty-sparkle sparkle-a">✦</span>
                  <span className="empty-sparkle sparkle-b">✧</span>
                </div>
                <h3>
                  {search
                    ? "No matching tasks"
                    : filter === "completed"
                      ? "Nothing completed just yet"
                      : filter === "active" && tasks.length
                        ? "All caught up!"
                        : "A fresh start"}
                </h3>
                <p>
                  {search
                    ? "Try another search, or add a new task above."
                    : filter === "completed"
                      ? "Finished tasks will show up here."
                      : filter === "active" && tasks.length
                        ? "You’ve finished everything on your list."
                        : "Add your first task and make today yours."}
                </p>
              </div>
            )}
          </div>

          <div className="list-footer">
            <span>
              {activeCount === 0
                ? "All done for now"
                : `${activeCount} ${activeCount === 1 ? "task" : "tasks"} left to do`}
            </span>
            <span className="footer-flourish">One step at a time <span>✳</span></span>
          </div>
        </section>

        <footer className="page-footer">
          Made for your focus <span>·</span> Your tasks stay saved on this device
        </footer>
      </main>

      {editingTask && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditingTask(null);
          }}
        >
          <form className="edit-modal" onSubmit={saveEdit}>
            <div className="modal-heading">
              <div>
                <p className="eyebrow">MAKE IT JUST RIGHT</p>
                <h2>Edit task</h2>
              </div>
              <button
                type="button"
                className="icon-button close-button"
                onClick={() => setEditingTask(null)}
                aria-label="Close edit dialog"
              >
                <Icon name="close" />
              </button>
            </div>
            <label className="field-label" htmlFor="edit-task-title">
              Task name
            </label>
            <input
              id="edit-task-title"
              className="modal-text-input"
              value={editingTask.draftTitle}
              onChange={(event) =>
                setEditingTask({ ...editingTask, draftTitle: event.target.value })
              }
              maxLength={160}
              autoFocus
            />
            <div className="modal-fields">
              <label>
                <span className="field-label">Due date</span>
                <input
                  className="modal-select"
                  type="date"
                  value={editingTask.draftDueDate}
                  onChange={(event) =>
                    setEditingTask({
                      ...editingTask,
                      draftDueDate: event.target.value,
                    })
                  }
                />
              </label>
              <label>
                <span className="field-label">Priority</span>
                <select
                  className="modal-select"
                  value={editingTask.draftPriority}
                  onChange={(event) =>
                    setEditingTask({
                      ...editingTask,
                      draftPriority: event.target.value,
                    })
                  }
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="cancel-button"
                onClick={() => setEditingTask(null)}
              >
                Cancel
              </button>
              <button className="save-button" type="submit" disabled={!editingTask.draftTitle.trim()}>
                Save changes
              </button>
            </div>
          </form>
        </div>
      )}

      {notice && (
        <div className="toast" role="status">
          <span className="toast-check">
            <Icon name="check" />
          </span>
          {notice}
        </div>
      )}
    </div>
  );
}

export default App;
