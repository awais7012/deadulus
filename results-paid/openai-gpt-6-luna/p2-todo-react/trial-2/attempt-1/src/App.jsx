import { useEffect, useMemo, useState } from "react";
import "./App.css";

const STORAGE_KEY = "daymark-todos";

const iconPaths = {
  plus: (
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  edit: (
    <>
      <path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </>
  ),
  close: <path d="m6 6 12 12M18 6 6 18" />,
};

function Icon({ name, size = 18, className = "" }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {iconPaths[name]}
    </svg>
  );
}

function readSavedTasks() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function todayAsInputValue() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function formatDate(dateString) {
  if (!dateString) return "";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(`${dateString}T12:00:00`));
}

function App() {
  const [tasks, setTasks] = useState(readSavedTasks);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newPriority, setNewPriority] = useState("normal");
  const [newDueDate, setNewDueDate] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // The app remains usable if browser storage is unavailable.
    }
  }, [tasks]);

  const completedCount = tasks.filter((task) => task.completed).length;
  const activeCount = tasks.length - completedCount;
  const progress = tasks.length
    ? Math.round((completedCount / tasks.length) * 100)
    : 0;

  const visibleTasks = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return tasks
      .filter((task) => {
        if (filter === "active" && task.completed) return false;
        if (filter === "completed" && !task.completed) return false;

        return (
          !normalizedQuery ||
          task.title.toLowerCase().includes(normalizedQuery) ||
          (task.notes || "").toLowerCase().includes(normalizedQuery)
        );
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return b.createdAt - a.createdAt;
      });
  }, [tasks, filter, query]);

  function addTask(event) {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title) return;

    const task = {
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`,
      title,
      notes: newNotes.trim(),
      priority: newPriority,
      dueDate: newDueDate,
      completed: false,
      createdAt: Date.now(),
    };

    setTasks((current) => [task, ...current]);
    setNewTitle("");
    setNewNotes("");
    setNewPriority("normal");
    setNewDueDate("");
  }

  function toggleTask(id) {
    setTasks((current) =>
      current.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      ),
    );
  }

  function startEditing(task) {
    setEditingId(task.id);
    setEditDraft({
      title: task.title,
      notes: task.notes || "",
      priority: task.priority || "normal",
      dueDate: task.dueDate || "",
    });
  }

  function cancelEditing() {
    setEditingId(null);
    setEditDraft(null);
  }

  function saveEdit(event, id) {
    event.preventDefault();
    const title = editDraft.title.trim();
    if (!title) return;

    setTasks((current) =>
      current.map((task) =>
        task.id === id ? { ...task, ...editDraft, title, notes: editDraft.notes.trim() } : task,
      ),
    );
    cancelEditing();
  }

  function deleteTask(id) {
    setTasks((current) => current.filter((task) => task.id !== id));
    if (editingId === id) cancelEditing();
  }

  function clearCompleted() {
    setTasks((current) => current.filter((task) => !task.completed));
  }

  const filters = [
    { id: "all", label: "All tasks", count: tasks.length },
    { id: "active", label: "In progress", count: activeCount },
    { id: "completed", label: "Completed", count: completedCount },
  ];

  return (
    <main className="app-shell">
      <div className="app-frame">
        <header className="topbar">
          <a className="brand" href="#" aria-label="Daymark home">
            <span className="brand-mark">
              <Icon name="check" size={19} />
            </span>
            <span>daymark</span>
          </a>
          <span className="topbar-note">A little more focus, every day.</span>
        </header>

        <section className="welcome">
          <div>
            <p className="eyebrow">YOUR PERSONAL SPACE</p>
            <h1>Make room for what matters.</h1>
            <p className="welcome-copy">
              One thing at a time. You’ve got this.
            </p>
          </div>
          <div className="progress-card" aria-label={`${progress}% of tasks complete`}>
            <div className="progress-copy">
              <span>Daily progress</span>
              <strong>{progress}%</strong>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin="0"
              aria-valuemax="100"
              aria-label="Tasks completed"
            >
              <span style={{ width: `${progress}%` }} />
            </div>
            <p>
              {completedCount} of {tasks.length} tasks complete
            </p>
          </div>
        </section>

        <section className="workspace" aria-label="Todo list">
          <div className="list-heading">
            <div>
              <h2>Your tasks</h2>
              <p>
                {activeCount === 1
                  ? "1 thing left on your list"
                  : `${activeCount} things left on your list`}
              </p>
            </div>
            <span className="today-pill">
              <Icon name="calendar" size={15} />
              {new Intl.DateTimeFormat("en", {
                weekday: "short",
                month: "short",
                day: "numeric",
              }).format(new Date())}
            </span>
          </div>

          <form className="add-card" onSubmit={addTask}>
            <div className="add-title-row">
              <span className="add-icon">
                <Icon name="plus" size={19} />
              </span>
              <input
                aria-label="Task title"
                className="title-input"
                placeholder="What would you like to get done?"
                value={newTitle}
                onChange={(event) => setNewTitle(event.target.value)}
                maxLength={120}
              />
              <button className="add-button" type="submit" disabled={!newTitle.trim()}>
                <Icon name="plus" size={17} />
                <span>Add task</span>
              </button>
            </div>
            <div className="add-options">
              <input
                className="notes-input"
                aria-label="Add a note (optional)"
                placeholder="Add a note..."
                value={newNotes}
                onChange={(event) => setNewNotes(event.target.value)}
                maxLength={240}
              />
              <label className="select-wrap">
                <span className="sr-only">Priority</span>
                <select
                  value={newPriority}
                  onChange={(event) => setNewPriority(event.target.value)}
                  aria-label="Priority"
                >
                  <option value="low">Low priority</option>
                  <option value="normal">Normal priority</option>
                  <option value="high">High priority</option>
                </select>
              </label>
              <label className="date-wrap">
                <Icon name="calendar" size={15} />
                <span className="sr-only">Due date</span>
                <input
                  type="date"
                  aria-label="Due date"
                  min={todayAsInputValue()}
                  value={newDueDate}
                  onChange={(event) => setNewDueDate(event.target.value)}
                />
              </label>
            </div>
          </form>

          <div className="toolbar">
            <div className="filter-tabs" role="tablist" aria-label="Filter tasks">
              {filters.map((item) => (
                <button
                  className={`filter-tab ${filter === item.id ? "is-selected" : ""}`}
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === item.id}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                  <span className="filter-count">{item.count}</span>
                </button>
              ))}
            </div>
            <label className="search-box">
              <Icon name="search" size={17} />
              <span className="sr-only">Search tasks</span>
              <input
                type="search"
                placeholder="Search tasks"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query && (
                <button
                  type="button"
                  className="search-clear"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                >
                  <Icon name="close" size={15} />
                </button>
              )}
            </label>
          </div>

          <div className="task-list" aria-live="polite">
            {visibleTasks.length > 0 ? (
              visibleTasks.map((task) => {
                const overdue =
                  task.dueDate &&
                  !task.completed &&
                  task.dueDate < todayAsInputValue();

                return (
                  <article
                    className={`task-card ${task.completed ? "is-complete" : ""}`}
                    key={task.id}
                  >
                    {editingId === task.id ? (
                      <form
                        className="edit-form"
                        onSubmit={(event) => saveEdit(event, task.id)}
                      >
                        <div className="edit-fields">
                          <input
                            autoFocus
                            className="edit-title"
                            aria-label="Edit task title"
                            value={editDraft.title}
                            onChange={(event) =>
                              setEditDraft({ ...editDraft, title: event.target.value })
                            }
                            maxLength={120}
                          />
                          <input
                            className="edit-notes"
                            aria-label="Edit task note"
                            placeholder="Add a note..."
                            value={editDraft.notes}
                            onChange={(event) =>
                              setEditDraft({ ...editDraft, notes: event.target.value })
                            }
                            maxLength={240}
                          />
                          <div className="edit-options">
                            <select
                              aria-label="Edit priority"
                              value={editDraft.priority}
                              onChange={(event) =>
                                setEditDraft({ ...editDraft, priority: event.target.value })
                              }
                            >
                              <option value="low">Low priority</option>
                              <option value="normal">Normal priority</option>
                              <option value="high">High priority</option>
                            </select>
                            <input
                              type="date"
                              aria-label="Edit due date"
                              min={todayAsInputValue()}
                              value={editDraft.dueDate}
                              onChange={(event) =>
                                setEditDraft({ ...editDraft, dueDate: event.target.value })
                              }
                            />
                          </div>
                        </div>
                        <div className="edit-actions">
                          <button className="text-button" type="button" onClick={cancelEditing}>
                            Cancel
                          </button>
                          <button
                            className="save-button"
                            type="submit"
                            disabled={!editDraft.title.trim()}
                          >
                            Save changes
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          className={`check-button ${task.completed ? "checked" : ""}`}
                          role="checkbox"
                          aria-checked={task.completed}
                          aria-label={
                            task.completed
                              ? `Mark ${task.title} as not complete`
                              : `Mark ${task.title} as complete`
                          }
                          onClick={() => toggleTask(task.id)}
                        >
                          {task.completed && <Icon name="check" size={15} />}
                        </button>
                        <div className="task-content">
                          <div className="task-title-line">
                            <h3>{task.title}</h3>
                            <span className={`priority-dot priority-${task.priority || "normal"}`}>
                              <span className="sr-only">{task.priority || "normal"} priority</span>
                            </span>
                          </div>
                          {task.notes && <p className="task-notes">{task.notes}</p>}
                          <div className="task-meta">
                            <span className={`priority-label priority-text-${task.priority || "normal"}`}>
                              {task.priority === "high"
                                ? "High priority"
                                : task.priority === "low"
                                  ? "Low priority"
                                  : "Normal priority"}
                            </span>
                            {task.dueDate && (
                              <span className={`due-date ${overdue ? "is-overdue" : ""}`}>
                                <Icon name="calendar" size={14} />
                                {overdue ? "Overdue · " : "Due "}
                                {formatDate(task.dueDate)}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="task-actions">
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={`Edit ${task.title}`}
                            onClick={() => startEditing(task)}
                          >
                            <Icon name="edit" size={17} />
                          </button>
                          <button
                            type="button"
                            className="icon-button delete-button"
                            aria-label={`Delete ${task.title}`}
                            onClick={() => deleteTask(task.id)}
                          >
                            <Icon name="trash" size={17} />
                          </button>
                        </div>
                      </>
                    )}
                  </article>
                );
              })
            ) : (
              <div className="empty-state">
                <div className="empty-illustration">
                  <span className="empty-spark">✦</span>
                  <Icon name={query ? "search" : "check"} size={25} />
                </div>
                <h3>
                  {query
                    ? "No matching tasks"
                    : filter === "completed"
                      ? "Nothing completed just yet"
                      : filter === "active"
                        ? "You’re all caught up"
                        : "Your list is a blank canvas"}
                </h3>
                <p>
                  {query
                    ? "Try another search, or clear it to see your whole list."
                    : filter === "active" && tasks.length > 0
                      ? "Take a moment to enjoy the progress you’ve made."
                      : "Add a task above and take the first small step."}
                </p>
                {query && (
                  <button className="text-button clear-search-button" onClick={() => setQuery("")}>
                    Clear search
                  </button>
                )}
              </div>
            )}
          </div>

          {completedCount > 0 && (
            <div className="list-footer">
              <span>
                <Icon name="check" size={15} />
                {completedCount} completed
              </span>
              <button type="button" className="text-button" onClick={clearCompleted}>
                Clear completed
              </button>
            </div>
          )}
        </section>

        <footer className="app-footer">
          <span>Small steps still move you forward.</span>
          <span>Your tasks are saved on this device</span>
        </footer>
      </div>
    </main>
  );
}

export default App;
