import { useState } from 'react';
import { Page, Header, Section, Card, Row, Input, Button, Tabs, InlineEdit, Empty, Badge, Footer, useCollection } from './kit.jsx';
import { starterTasks, filters } from './data';

export default function App() {
  const tasks = useCollection(starterTasks);
  const [text, setText] = useState('');
  const [filter, setFilter] = useState('All');

  const left = tasks.items.filter((t) => !t.done).length;
  const visible = tasks.items.filter((t) => (filter === 'All' ? true : filter === 'Active' ? !t.done : t.done));

  const addTask = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    tasks.add({ text: text.trim(), done: false });
    setText('');
  };

  return (
    <Page theme="forest-green">
      <Header brand="TeamTasks" right={<Badge>{left} left</Badge>} />
      <Section title="Today" subtitle="Add, finish, edit and remove tasks.">
        <div className="stack">
          <Card>
            <form className="row" onSubmit={addTask}>
              <div style={{ flex: '1 1 12rem' }}>
                <Input label="New task" placeholder="What needs doing?" value={text} onChange={(e) => setText(e.target.value)} />
              </div>
              <Button type="submit">Add</Button>
            </form>
          </Card>
          <Tabs items={filters} value={filter} onChange={setFilter} />
          <Card>
            {visible.length === 0 ? (
              <Empty message="No tasks here. Add one above." />
            ) : (
              visible.map((t) => (
                <div className={'line' + (t.done ? ' done' : '')} key={t.id}>
                  <div className="line-main">
                    <input
                      type="checkbox"
                      aria-label={'Mark done: ' + t.text}
                      checked={t.done}
                      onChange={() => tasks.toggle(t.id)}
                    />
                    <InlineEdit value={t.text} onSave={(v) => tasks.update(t.id, { text: v })} />
                  </div>
                  <Button variant="danger" size="sm" onClick={() => tasks.remove(t.id)}>Delete</Button>
                </div>
              ))
            )}
          </Card>
        </div>
      </Section>
      <Footer>{left} of {tasks.items.length} tasks left</Footer>
    </Page>
  );
}
