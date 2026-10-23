import React from 'react';
import TodoList from './TodoList';
import TodoForm from './TodoForm';

function App() {
  return (
    <div className="app">
      <h1>Todo App</h1>
      <TodoList />
      <TodoForm />
    </div>
  );
}

export default App;
