import React from 'react';

function TodoItem({ id, text, handleDelete, handleUpdate }) {
  return (
    <li>
      <span>{text}</span>
      <button onClick={() => handleDelete(id)}>Delete</button>
      <button onClick={() => handleUpdate(id, 'Updated Todo')}>Update</button>
    </li>
  );
}

export default TodoItem;
