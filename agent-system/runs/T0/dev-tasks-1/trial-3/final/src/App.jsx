import React, { useState } from 'react';
import { useCollection, useFilter, Button, Input, Tabs, InlineEdit, Empty, Page, Header, CartButton } from './kit.jsx';
import { tasks } from './data.js';

const TaskCard = ({ task, onToggle, onEdit, onDelete }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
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
);

const App = () => {
  const [newTask, setNewTask] = useState('');
  const [filter, setFilter] = useState('All');

  const { items, add, update, remove } = useCollection(tasks);
  const shown = useFilter(items, newTask, ['text']);

  const onAdd = () => {
    if (newTask.trim()) {
      add({ text: newTask, done: false });
      setNewTask('');
    }
  };

  const onToggle = (id) => update(id, { done: !items.find((t) => t.id === id).done });
  const onEdit = (id, updates) => update(id, updates);
  const onDelete = (id) => remove(id);

  return (
    <Page theme="sunset-coral">
      <Header
        brand="Task Manager"
        right={<CartButton count={shown.filter((t) => !t.done).length} />}
      />
      <Hero
        title="Your Tasks"
        subtitle="Manage your team's tasks efficiently"
        actions={
          <Button variant="primary" onClick={onAdd}>
            Add Task
          </Button>
        }
      />
      <Section id="tasks" title="Tasks" subtitle="View and manage your tasks">
        <Tabs
          items={['All', 'Active', 'Done']}
          value={filter}
          onChange={setFilter}
        />
        <Grid min={1}>
          {shown
            .filter((t) => (filter === 'All' ? true : t.done === (filter === 'Done')))
            .map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onToggle={onToggle}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
        </Grid>
        {shown.length === 0 && <Empty message="No tasks to show." />}
      </Section>
      <Footer>
        <Input
          label="New Task"
          value={newTask}
          onChange={(e) => setNewTask(e.target.value)}
        />
      </Footer>
    </Page>
  );
};

export default App;
