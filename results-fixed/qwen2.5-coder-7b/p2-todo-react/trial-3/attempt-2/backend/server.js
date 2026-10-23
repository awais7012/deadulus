   const express = require('express');
   const cors = require('cors');
   const bodyParser = require('body-parser');
   const app = express();
   const port = 3000;

   app.use(cors());
   app.use(bodyParser.json());

   let todos = [];

   app.get('/todos', (req, res) => {
     res.json(todos);
   });

   app.post('/todos', (req, res) => {
     const newTodo = { id: Date.now(), text: req.body.text };
     todos.push(newTodo);
     res.status(201).json(newTodo);
   });

   app.put('/todos/:id', (req, res) => {
     const id = parseInt(req.params.id);
     const updatedTodo = { id, text: req.body.text };
     todos = todos.map(todo => (todo.id === id ? updatedTodo : todo));
     res.json(updatedTodo);
   });

   app.delete('/todos/:id', (req, res) => {
     const id = parseInt(req.params.id);
     todos = todos.filter(todo => todo.id !== id);
     res.status(204).send();
   });

   app.listen(port, () => {
     console.log(`Server running at http://localhost:${port}`);
   });
   