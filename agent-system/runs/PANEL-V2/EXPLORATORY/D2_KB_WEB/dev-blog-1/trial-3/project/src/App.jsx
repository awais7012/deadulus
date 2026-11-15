import React, { useState } from 'react';
import posts from './data';

const App = () => {
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);

  const filteredPosts = posts.filter(post => 
    (category === 'All' || post.category === category) &&
    post.title.toLowerCase().includes(search.toLowerCase())
  );

  const handleOpen = (id) => {
    setOpenId(id);
  };

  const handleClose = () => {
    setOpenId(null);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>My Blog</h1>
        <p>Posts: {filteredPosts.length}</p>
      </header>
      <main className="main">
        <div className="search">
          <input
            type="text"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button onClick={() => setCategory('All')}>All</button>
          <button onClick={() => setCategory('Engineering')}>Engineering</button>
          <button onClick={() => setCategory('Design')}>Design</button>
          <button onClick={() => setCategory('Research')}>Research</button>
        </div>
        <div className="posts">
          {filteredPosts.length > 0 ? (
            filteredPosts.map(post => (
              <div key={post.id} className="post" onClick={() => handleOpen(post.id)}>
                <h2>{post.title}</h2>
                <p>{post.date}</p>
                <p>{post.author}</p>
                <p>{post.excerpt}</p>
                <p>{post.category}</p>
              </div>
            ))
          ) : (
            <p>No posts match</p>
          )}
        </div>
      </main>
      {openId && (
        <div className="modal">
          <div className="modal-content">
            <h2>{posts.find(p => p.id === openId).title}</h2>
            <p>{posts.find(p => p.id === openId).date}</p>
            <p>{posts.find(p => p.id === openId).author}</p>
            <p>{posts.find(p => p.id === openId).body}</p>
            <button onClick={handleClose}>Back</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
