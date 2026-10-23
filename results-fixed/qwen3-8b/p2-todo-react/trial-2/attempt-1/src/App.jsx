import { useState, useEffect } from 'react';

export default function App() {
  const [todos, setTodos] = useState([]);
  const [input, setInput] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');

  useEffect(() => {
    const storedTodos = JSON.parse(localStorage.getItem('todos')) || [];
    setTodos(storedTodos);
  }, []);

  useEffect(() => {
    localStorage.setItem('todos', JSON.stringify(todos));
  }, [todos]);

  const addTodo = () => {
    if (input.trim()) {
      const newTodo = {
        id: Date.now(),
        text: input,
        completed: false,
      };
      setTodos([...todos, newTodo]);
      setInput('');
    }
  };

  const toggleComplete = (id) => {
    setTodos(
      todos.map(todo =>
        todo.id === id ? { ...todo, completed: !todo.completed } : todo
      )
    );
  };

  const startEdit = (id) => {
    const todoToEdit = todos.find(todo => todo.id === id);
    if (todoToEdit) {
      setEditingId(id);
      setEditingText(todoToEdit.text);
    }
  };

  const saveEdit = () => {
    if (editingId !== null && editingText.trim()) {
      setTodos(
        todos.map(todo =>
          todo.id === editingId ? { ...todo, text: editingText } : todo
        )
      );
      setEditingId(null);
      setEditingText('');
    }
  };

  const deleteTodo = (id) => {
    setTodos(todos.filter(todo => todo.id !== id));
  };

  return (
    <div className="app">
      <div className="todo-container">
        <h1>My Todo App</h1>
        <div className="input-group">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Add a new task..."
            className="todo-input"
          />
          <button onClick={addTodo} className="add-button">Add</button>
        </div>
        <ul className="todo-list">
          {todos.map(todo => (
            <li 
              key={todo.id} 
              className={`todo-item ${todo.completed ? 'completed' : ''}`}
            >
              <div className="todo-content">
                <input
                  type="checkbox"
                  checked={todo.completed}
                  onChange={() => toggleComplete(todo.id)}
                  className="checkbox"
                />
                <span className={todo.completed ? 'completed-text' : ''}>
                  {todo.text}
                </span>
              </div>
              <div className="todo-actions">
                <button 
                  onClick={() => startEdit(todo.id)} 
                  className="edit-button"
                >
                  Edit
                </button>
                <button 
                  onClick={() => deleteTodo(todo.id)} 
                  className="delete-button"
                >
                  Delete
               </button>
              </div>
            </li>
          ))}
        </ul>
        {editingId !== null && (
          <div className="edit-modal">
            <input
              type="text"
              value={editingText}
              onChange={(e) => setEditingText(e.target.value)}
              className="edit-input"
            />
            <button onClick={saveEdit} className="save-button">Save</button>
            <button 
              onClick={() => setEditingId(null)} 
              className="cancel-button"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
