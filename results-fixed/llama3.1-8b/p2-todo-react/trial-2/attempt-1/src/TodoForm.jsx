import React, { useState } from 'react';
import axios from 'axios';

function TodoForm() {
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = e => {
    e.preventDefault();
    setLoading(true);
    axios.post('/api/todos', { title })
      .then(() => {
        window.location.reload();
      })
      .catch(error => {
        console.error(error);
      });
  };

  return (
    <div className="todo-form">
      <h2>Add Todo</h2>
      <form onSubmit={handleSubmit}>
        <input
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Title"
        />
        <button type="submit" disabled={loading}>
          {loading ? 'Loading...' : 'Add Todo'}
        </button>
      </form>
    </div>
  );
}

export default TodoForm;
