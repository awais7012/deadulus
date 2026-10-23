import React, { useState, useEffect } from 'react';
import TodoForm from './TodoForm';
import TodoItem from './TodoItem';

function TodoList() {
  const [todos, setTodos] = useState([]);
  const [newTodo, setNewTodo] = useState('');

  useEffect(() => {
    fetch('/api/todos')
      .then(response => response.json())
      .then(data => setTodos(data));
  }, []);

  const handleSubmit = (event) => {
    event.preventDefault();
    fetch('/api/todos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: newTodo }),
    })
      .then(response => response.json())
      .then(newTodo => setNewTodo(''));
  };

  const handleDelete = (id) => {
    fetch(`/api/todos/${id}`, { method: 'DELETE' })
      .then(() => setTodos(todos.filter((todo) => todo.id !== id)));
  };

  const handleUpdate = (id, text) => {
    fetch(`/api/todos/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })
      .then(() => setTodos(todos.map((todo) => (todo.id === id ? { ...todo, text } : todo))));
  };

  return (
    <div className="todo-list">
      <h2>Todo List</h2>
      <TodoForm
        onSubmit={handleSubmit}
        value={newTodo}
        onChange={(event) => setNewTodo(event.target.value)}
      />
      <ul>
        {todos.map((todo) => (
          <TodoItem
            key={todo.id}
            id={todo.id}
            text={todo.text}
            onDelete={handleDelete}
            onUpdate={(text) => handleUpdate(todo.id, text)}
          />
        ))}
      </ul>
    </div>
  );
}

export default TodoList;
