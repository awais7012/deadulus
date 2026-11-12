import React, { useState } from 'react';
import { initialTasks } from './data';

const App = () => {
  const [tasks, setTasks] = useState(initialTasks);
  const [text, setText] = useState('');
  const [filter, setFilter] = useState('all');

  const addItem = () => {
    if (!text.trim()) return;
    setTasks([...tasks, { id: Date.now(), text: text.trim(), done: false }]);
    setText('');
  };

  const toggle = (id) => {
    setTasks(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const rename = (id, t) => {
    setTasks(tasks.map((t) => (t.id === id ? { ...t, text: t.trim() } : t)));
  };

  const removeItem = (id) => {
    setTasks(tasks.filter((t) => t.id !== id));
  };

  const filteredTasks = tasks.filter((t) => {
    if (filter === 'all') return true;
    if (filter === 'active') return !t.done;
    if (filter === 'done') return t.done;
    return true;
  });

  const count = tasks.filter((t) => !t.done).length;

  return (
    <div className="app">
      <header>
        <h1>Task Manager</h1>
        <span>{count} left</span>
      </header>
      <main>
        <div className="input-container">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add a new task"
          />
          <button type="button" onClick={addItem}>Add</button>
        </div>
        <div className="filter-container">
          <button type="button" onClick={() => setFilter('all')}>All</button>
          <button type="button" onClick={() => setFilter('active')}>Active</button>
          <button type="button" onClick={() => setFilter('done')}>Done</button>
        </div>
        <ul>
          {filteredTasks.length > 0 ? (
            filteredTasks.map((task) => (
              <li key={task.id} className={task.done ? 'done' : ''}>
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => toggle(task.id)}
                />
                <span contentEditable onInput={(e) => rename(task.id, e.target.innerText)}>{task.text}</span>
                <button type="button" onClick={() => removeItem(task.id)}>Delete</button>
              </li>
            ))
          ) : (
            <p>Nothing here yet.</p>
          )}
        </ul>
      </main>
    </div>
  );
};

export default App;
