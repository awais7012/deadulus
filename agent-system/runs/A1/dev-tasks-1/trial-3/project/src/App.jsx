import React, { useState } from 'react';
import { initialTasks } from './data';

const App = () => {
  const [tasks, setTasks] = useState(initialTasks);
  const [newTask, setNewTask] = useState('');
  const [filter, setFilter] = useState('all');

  const addTask = () => {
    if (newTask.trim()) {
      setTasks([...tasks, { id: Date.now(), text: newTask, done: false }]);
      setNewTask('');
    }
  };

  const toggleTask = (id) => {
    setTasks(tasks.map(task => task.id === id ? { ...task, done: !task.done } : task));
  };

  const editTask = (id, newText) => {
    setTasks(tasks.map(task => task.id === id ? { ...task, text: newText } : task));
  };

  const deleteTask = (id) => {
    setTasks(tasks.filter(task => task.id !== id));
  };

  const filteredTasks = tasks.filter(task => {
    if (filter === 'all') return true;
    if (filter === 'active') return !task.done;
    if (filter === 'done') return task.done;
    return false;
  });

  return (
    <div className="app">
      <header className="header">
        <h1>Task Manager</h1>
        <span>{filteredTasks.filter(task => !task.done).length} left</span>
      </header>
      <main className="main">
        <div className="task-input">
          <input
            type="text"
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            placeholder="Add a new task"
          />
          <button onClick={addTask}>Add</button>
        </div>
        <div className="task-list">
          {filteredTasks.length > 0 ? (
            filteredTasks.map(task => (
              <div key={task.id} className={`task ${task.done ? 'done' : ''}`}>
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => toggleTask(task.id)}
                />
                <span contentEditable={task.done} suppressContentEditableWarning>
                  {task.text}
                </span>
                <button onClick={() => editTask(task.id, prompt('Edit task', task.text))}>
                  Edit
                </button>
                <button onClick={() => deleteTask(task.id)}>Delete</button>
              </div>
            ))
          ) : (
            <p>No tasks to show.</p>
          )}
        </div>
        <div className="filter-buttons">
          <button onClick={() => setFilter('all')}>All</button>
          <button onClick={() => setFilter('active')}>Active</button>
          <button onClick={() => setFilter('done')}>Done</button>
        </div>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Task Manager</p>
      </footer>
    </div>
  );
};

export default App;
