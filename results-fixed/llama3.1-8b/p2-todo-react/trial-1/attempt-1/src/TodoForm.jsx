import React from 'react';

function TodoForm({ onSubmit, value, onChange }) {
  return (
    <form onSubmit={onSubmit}>
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder="Enter new todo"
      />
      <button type="submit">Add Todo</button>
    </form>
  );
}

export default TodoForm;
