import React, { useState } from 'react';
import { useCollection, useFilter, useToggle } from './kit.jsx';
import { tasks } from './data.js';
import { Page, Header, Section, Grid, Card, Button, Input, Tabs, InlineEdit, Notice, CartButton } from './kit.jsx';

const TaskCard = ({ task, onToggle, onEdit, onDelete }) => (
  <Card hover flush>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div>
        <input
          type="checkbox"
          checked={task.done}
          onChange={() => onToggle(task.id)}
          style={{ marginRight: '8px' }}
        />
        <InlineEdit
          value={task.text}
          onSave={(newText) => onEdit(task.id, { text: newText })}
          style={{ flex: 1 }}
        />
      </div>
      <Button variant="danger" onClick={() => onDelete(task.id)} size="sm">
        Delete
      </Button>
    </div>
  </Card>
);

const TaskManager = () => {
  const [newTask, setNewTask] = useState('');
  const [filter, setFilter] = useToggle('All');
  const shownTasks = useFilter(tasks, newTask.toLowerCase(), ['text']);

  const filteredTasks = shownTasks.filter((task) => {
    if (filter === 'All') return true;
    if (filter === 'Active') return !task.done;
    if (filter === 'Done') return task.done;
    return false;
  });

  const addTask = () => {
    if (newTask.trim()) {
      tasks.push({ id: Date.now().toString(), text: newTask, done: false });
      setNewTask('');
    }
  };

  const toggleTask = (id) => {
    tasks.forEach((task) => {
      if (task.id === id) task.done = !task.done;
    });
  };

  const editTask = (id, updates) => {
    tasks.forEach((task) => {
      if (task.id === id) Object.assign(task, updates);
    });
  };

  const deleteTask = (id) => {
    const index = tasks.findIndex((task) => task.id === id);
    if (index !== -1) tasks.splice(index, 1);
  };

  return (
    <Page theme="calm-indigo">
      <Header brand="Task Manager" right={<CartButton count={filteredTasks.filter((t) => !t.done).length} onClick={() => {}} />} />
      <Section id="tasks" title="Tasks" subtitle="Manage your team's tasks">
        <Grid min={2}>
          {filteredTasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onToggle={toggleTask}
              onEdit={editTask}
              onDelete={deleteTask}
            />
          ))}
        </Grid>
        {filteredTasks.length === 0 && <Notice tone="muted">No tasks found.</Notice>}
      </Section>
      <Section id="add-task" title="Add Task">
        <Input
          label="New Task"
          value={newTask}
          onChange={(e) => setNewTask(e.target.value)}
        />
        <Button variant="primary" onClick={addTask}>
          Add
        </Button>
      </Section>
      <Section id="filters" title="Filters">
        <Tabs
          items={['All', 'Active', 'Done']}
          value={filter}
          onChange={setFilter}
        />
      </Section>
    </Page>
  );
};

export default TaskManager;
