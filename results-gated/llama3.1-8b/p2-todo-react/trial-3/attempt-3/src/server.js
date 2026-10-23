import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);

app.use(express.json());
app.use(express.static('public'));

app.get('/api/todos', (req, res) => {
  res.json([
    { id: 1, text: 'Buy milk' },
    { id: 2, text: 'Walk the dog' },
  ]);
});

app.post('/api/todos', (req, res) => {
  const newTodo = { id: 3, text: req.body.text };
  res.json(newTodo);
});

app.put('/api/todos/:id', (req, res) => {
  const id = req.params.id;
  const updatedTodo = { id, text: req.body.text };
  res.json(updatedTodo);
});

app.delete('/api/todos/:id', (req, res) => {
  const id = req.params.id;
  res.json([]);
});

httpServer.listen(3000, () => {
  console.log('Server listening on port 3000');
});
