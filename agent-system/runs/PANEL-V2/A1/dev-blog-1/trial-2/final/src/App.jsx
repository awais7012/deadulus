import React, { useState } from 'react';
import posts from './data';

const App = () => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedPost, setSelectedPost] = useState(null);

  const filteredPosts = posts.filter(post => {
    const matchesSearch = post.title.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = category === 'All' || post.category === category;
    return matchesSearch && matchesCategory;
  });

  const handlePostClick = (id) => {
    setSelectedPost(posts.find(post => post.id === id));
  };

  const handleBackClick = () => {
    setSelectedPost(null);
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
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="All">All</option>
            <option value="Engineering">Engineering</option>
            <option value="Design">Design</option>
            <option value="Research">Research</option>
          </select>
        </div>
        {selectedPost ? (
          <div className="post">
            <h2>{selectedPost.title}</h2>
            <p>{selectedPost.author}</p>
            <p>{selectedPost.date}</p>
            <p>{selectedPost.body}</p>
            <button onClick={handleBackClick}>Back</button>
          </div>
        ) : (
          <div className="posts">
            {filteredPosts.map(post => (
              <div key={post.id} className="post-card" onClick={() => handlePostClick(post.id)}>
                <h3>{post.title}</h3>
                <p>{post.date}</p>
                <p>{post.author}</p>
                <p>{post.excerpt}</p>
                <p>{post.category}</p>
              </div>
            ))}
            {filteredPosts.length === 0 && <p>No posts match</p>}
          </div>
        )}
      </main>
      <footer className="footer">
        <p>&copy; 2023 My Blog</p>
      </footer>
    </div>
  );
};

export default App;
