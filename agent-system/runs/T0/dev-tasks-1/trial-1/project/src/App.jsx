import React, { useState } from 'react';
import { useCollection } from './kit.jsx';
import { tasks as initialTasks } from './data.js';
import { Page, Header, Section, Grid, Card, Button, Input, Tabs, InlineEdit, Notice } from './kit.jsx';

const TaskCard = ({ task, onToggle, onEdit, onDelete }) => (
  <Card hover flush>
    <div>
      <input
        type="checkbox"
        checked={task.done}
        onChange={() => onToggle(task.id)}
      />
      <InlineEdit
        value={task.text}
        onSave={(newText) => onEdit(task.id, { text: newText })}
      />
      <Button variant="danger" onClick={() => onDelete(task.id)}>
        Delete
      </Button>
    </div>
  </Card>
);

const TaskManager = () => {
  const [tasks, { add, update, remove }] = useCollection(initialTasks);
  const [query, setQuery] = useState('');

  const filteredTasks = useFilter(tasks, query, ['text']);

  const handleAdd = (text) => {
    add({ text, done: false });
  };

  const handleToggle = (id) => {
    update(id, { done: !tasks.find(t => t.id === id).done });
  };

  const handleEdit = (id, updates) => {
    update(id, updates);
  };

  const handleDelete = (id) => {
    remove(id);
  };

  return (
    <Page theme="calm-indigo">
      <Header
        brand="Task Manager"
        right={
          <CartButton count={tasks.filter(t => !t.done).length} onClick={() => {}} />
        }
      />
      <Section title="Tasks" subtitle="Manage your tasks">
        <Grid min={2}>
          {filteredTasks.map(task => (
            <TaskCard
              key={task.id}
              task={task}
              onToggle={handleToggle}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ))}
        </Grid>
      </Section>
      <Section title="Add Task">
        <Input
          label="Task"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button variant="primary" onClick={() => handleAdd(query)}>
          Add
        </Button>
      </Section>
      <Section title="Filters">
        <Tabs
          items={['All', 'Active', 'Done']}
          value={query}
          onChange={(value) => setQuery(value)}
        />
      </Section>
      {tasks.length === 0 && <Notice tone="info">No tasks to show.</Notice>}
    </Page>
  );
};

export default TaskManager;
