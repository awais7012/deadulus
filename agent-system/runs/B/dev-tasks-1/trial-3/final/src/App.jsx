import React, { useState } from 'react';
import './App.css';

const App = () => {
  const [tasks, setTasks] = useState([
    { id: 1, text: 'Task 1', done: false },
    { id: 2, text: 'Task 2', done: false },
    { id: 3, text: 'Task 3', done: false },
    { id: 4, text: 'Task 4', done: false },
  ]);
  const [newTask, setNewTask] = useState('');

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

  const filterTasks = (filter) => {
    switch (filter) {
      case 'Active':
        return tasks.filter(task => !task.done);
      case 'Done':
        return tasks.filter(task => task.done);
      default:
        return tasks;
    }
  };

  const filteredTasks = filterTasks('All');

  return (
    <div className="app">
      <header>
        <h1>Task Manager</h1>
        <span>{tasks.filter(task => !task.done).length} left</span>
      </header>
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
              <input
                type="text"
                value={task.text}
                onChange={(e) => editTask(task.id, e.target.value)}
                disabled={task.done}
              />
              <button onClick={() => deleteTask(task.id)}>Delete</button>
            </div>
          ))
        ) : (
          <p>No tasks to show.</p>
        )}
      </div>
      <div className="filter-buttons">
        <button onClick={() => filterTasks('All')}>All</button>
        <button onClick={() => filterTasks('Active')}>Active</button>
        <button onClick={() => filterTasks('Done')}>Done</button>
      </div>
    </div>
  );
};

export default App;
