import React, { useState } from 'react';
import posts from './data';

const App = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedPost, setSelectedPost] = useState(null);

  const filteredPosts = posts.filter(post => {
    const titleMatch = post.title.toLowerCase().includes(searchTerm.toLowerCase());
    const categoryMatch = selectedCategory === 'All' || post.category === selectedCategory;
    return titleMatch && categoryMatch;
  });

  const handleSearchChange = (event) => {
    setSearchTerm(event.target.value);
  };

  const handleCategoryChange = (event) => {
    setSelectedCategory(event.target.value);
  };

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
        <div className="search-filter">
          <input
            type="text"
            placeholder="Search..."
            value={searchTerm}
            onChange={handleSearchChange}
          />
          <select value={selectedCategory} onChange={handleCategoryChange}>
            <option value="All">All</option>
            <option value="Engineering">Engineering</option>
            <option value="Design">Design</option>
            <option value="Research">Research</option>
          </select>
        </div>
        {selectedPost ? (
          <div className="post-detail">
            <h2>{selectedPost.title}</h2>
            <p>Author: {selectedPost.author}</p>
            <p>Date: {selectedPost.date}</p>
            <p>{selectedPost.body}</p>
            <button onClick={handleBackClick}>Back</button>
          </div>
        ) : (
          <div className="post-list">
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
