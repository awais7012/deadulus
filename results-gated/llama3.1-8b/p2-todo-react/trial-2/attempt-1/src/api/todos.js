import express from 'express';
import axios from 'axios';

const app = express();
app.use(express.json());

const todos = [
  { id: 1, title: 'Todo 1' },
  { id: 2, title: 'Todo 2' },
  { id: 3, title: 'Todo 3' },
];

app.get('/api/todos', (req, res) => {
  res.json(todos);
});

app.post('/api/todos', (req, res) => {
  const newTodo = { id: todos.length + 1, title: req.body.title };
  todos.push(newTodo);
  res.json(newTodo);
});

app.delete('/api/todos/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = todos.findIndex(todo => todo.id === id);
  if (index !== -1) {
    todos.splice(index, 1);
  }
  res.json({ message: 'Todo deleted' });
});

const port = 3000;
app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
