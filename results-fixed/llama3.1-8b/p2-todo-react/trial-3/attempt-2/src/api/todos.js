import express from 'express';
import { v4 as uuidv4 } from 'uuid';

const app = express();
app.use(express.json());

const todos = [
  { id: uuidv4(), text: 'Buy milk' },
  { id: uuidv4(), text: 'Walk the dog' },
];

app.get('/api/todos', (req, res) => {
  res.json(todos);
});

app.post('/api/todos', (req, res) => {
  const newTodo = { id: uuidv4(), text: req.body.text };
  todos.push(newTodo);
  res.json(newTodo);
});

app.put('/api/todos/:id', (req, res) => {
  const id = req.params.id;
  const updatedTodo = todos.find((todo) => todo.id === id);
  if (updatedTodo) {
    updatedTodo.text = req.body.text;
  }
  res.json(updatedTodo);
});

app.delete('/api/todos/:id', (req, res) => {
  const id = req.params.id;
  const updatedTodos = todos.filter((todo) => todo.id !== id);
  res.json(updatedTodos);
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
