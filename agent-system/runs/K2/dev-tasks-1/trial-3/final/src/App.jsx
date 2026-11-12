import React, { useState } from 'react';
import { initialTasks } from './data';

const App = () => {
  const [tasks, setTasks] = useState(initialTasks);
  const [text, setText] = useState('');
  const [filter, setFilter] = useState('all');

  const addTask = () => {
    if (!text.trim()) return;
    setTasks([...tasks, { id: Date.now(), text: text.trim(), done: false }]);
    setText('');
  };

  const toggleTask = (id) => {
    setTasks(tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task)));
  };

  const editTask = (id, newText) => {
    setTasks(tasks.map((task) => (task.id === id ? { ...task, text: newText } : task)));
  };

  const removeTask = (id) => {
    setTasks(tasks.filter((task) => task.id !== id));
  };

  const filteredTasks = tasks.filter((task) => {
    if (filter === 'all') return true;
    if (filter === 'active') return !task.done;
    if (filter === 'done') return task.done;
    return true;
  });

  return (
    <div className="container">
      <header>
        <h1>Task Manager</h1>
        <span>{filteredTasks.filter((task) => !task.done).length} left</span>
      </header>
      <main>
        <div>
          <input type="text" value={text} onChange={(e) => setText(e.target.value)} />
          <button type="button" onClick={addTask}>Add</button>
        </div>
        <div>
          <button type="button" onClick={() => setFilter('all')}>All</button>
          <button type="button" onClick={() => setFilter('active')}>Active</button>
          <button type="button" onClick={() => setFilter('done')}>Done</button>
        </div>
        <ul>
          {filteredTasks.length > 0 ? (
            filteredTasks.map((task) => (
              <li key={task.id}>
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => toggleTask(task.id)}
                />
                <span
                  contentEditable={task.done}
                  suppressContentEditableWarning
                  onBlur={(e) => editTask(task.id, e.target.textContent)}
                >
                  {task.text}
                </span>
                <button type="button" onClick={() => removeTask(task.id)}>Delete</button>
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
