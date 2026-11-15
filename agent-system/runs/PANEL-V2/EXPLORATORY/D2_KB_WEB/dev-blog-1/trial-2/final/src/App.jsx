import React, { useState } from 'react';
import { posts } from './data';

const App = () => {
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);

  const filteredPosts = posts.filter(post => 
    (category === 'All' || post.category === category) &&
    post.title.toLowerCase().includes(search.toLowerCase())
  );

  const handlePostClick = (id) => {
    setOpenId(id);
  };

  const handleBackClick = () => {
    setOpenId(null);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>My Blog</h1>
        <p>Posts: {filteredPosts.length}</p>
      </header>
      <main className="main">
        <div className="search-filter">
          <input
            type="text"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="category-buttons">
            <button onClick={() => setCategory('All')} aria-pressed={category === 'All'}>All</button>
            <button onClick={() => setCategory('Engineering')} aria-pressed={category === 'Engineering'}>Engineering</button>
            <button onClick={() => setCategory('Design')} aria-pressed={category === 'Design'}>Design</button>
            <button onClick={() => setCategory('Research')} aria-pressed={category === 'Research'}>Research</button>
          </div>
        </div>
        <div className="posts">
          {filteredPosts.length > 0 ? (
            filteredPosts.map(post => (
              <div key={post.id} className="post-card" onClick={() => handlePostClick(post.id)}>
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
        <div className="post-detail">
          <button onClick={handleBackClick}>Back</button>
          {posts.find(post => post.id === openId) && (
            <div>
              <h1>{posts.find(post => post.id === openId).title}</h1>
              <p>{posts.find(post => post.id === openId).date}</p>
              <p>{posts.find(post => post.id === openId).author}</p>
              <p>{posts.find(post => post.id === openId).body}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default App;
