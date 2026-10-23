import React from 'react';

function TodoItem({ id, text, onDelete, onUpdate }) {
  return (
    <li>
      <span>{text}</span>
      <button onClick={() => onDelete(id)}>Delete</button>
      <input
        type="text"
        value={text}
        onChange={(event) => onUpdate(event.target.value)}
        placeholder="Edit todo"
      />
    </li>
  );
}

export default TodoItem;
