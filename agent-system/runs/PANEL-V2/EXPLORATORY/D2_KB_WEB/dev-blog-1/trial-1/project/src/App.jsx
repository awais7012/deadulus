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

  const handleCategoryChange = (event) => {
    setCategory(event.target.value);
  };

  const handleSearchChange = (event) => {
    setSearch(event.target.value);
  };

  const handlePostClick = (id) => {
    setOpenId(id);
  };

  const handleBackClick = () => {
    setOpenId(null);
  };

  return (
    <div className="App">
      <header className="App-header">
        <h1>My Blog</h1>
        <p>Posts: {filteredPosts.length}</p>
      </header>
      <main className="App-main">
        <div className="App-controls">
          <input
            type="text"
            placeholder="Search..."
            value={search}
            onChange={handleSearchChange}
          />
          <select value={category} onChange={handleCategoryChange}>
            <option value="All">All</option>
            <option value="Engineering">Engineering</option>
            <option value="Design">Design</option>
            <option value="Research">Research</option>
          </select>
        </div>
        <div className="App-posts">
          {filteredPosts.length > 0 ? (
            filteredPosts.map(post => (
              <div key={post.id} className="App-post" onClick={() => handlePostClick(post.id)}>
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
        <div className="App-detail">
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
