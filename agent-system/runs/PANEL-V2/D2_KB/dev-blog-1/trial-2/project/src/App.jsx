import React, { useState } from 'react';
import posts from './data';

const App = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [postsPerPage, setPostsPerPage] = useState(6);

  const filteredPosts = posts.filter(post => 
    post.title.toLowerCase().includes(query.toLowerCase()) &&
    (category === 'All' || post.category === category)
  );

  const indexOfLastPost = currentPage * postsPerPage;
  const indexOfFirstPost = indexOfLastPost - postsPerPage;
  const currentPosts = filteredPosts.slice(indexOfFirstPost, indexOfLastPost);

  const paginate = pageNumber => setCurrentPage(pageNumber);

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
            placeholder="Search posts..."
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
          <select value={category} onChange={e => setCategory(e.target.value)}>
            <option value="All">All</option>
            <option value="Engineering">Engineering</option>
            <option value="Design">Design</option>
            <option value="Research">Research</option>
          </select>
        </div>
        <div className="posts">
          {currentPosts.map(post => (
            <div key={post.id} className="post-card" onClick={() => window.location.href = `/post/${post.id}`}>
              <h2>{post.title}</h2>
              <p>{post.date}</p>
              <p>{post.author}</p>
              <p>{post.excerpt}</p>
              <p>{post.category}</p>
            </div>
          ))}
        </div>
        <div className="pagination">
          {Array.from({ length: Math.ceil(filteredPosts.length / postsPerPage) }, (_, i) => (
            <button key={i + 1} onClick={() => paginate(i + 1)}>{i + 1}</button>
          ))}
        </div>
      </main>
      <footer className="footer">
        <p>&copy; 2023 My Blog</p>
      </footer>
    </div>
  );
};

export default App;
