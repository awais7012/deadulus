import React, { useState, useMemo } from 'react';
import posts from './data';

const App = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(6);

  const visiblePosts = useMemo(() => {
    const filtered = posts.filter(p => 
      category === 'All' || p.category === category
    ).filter(p => 
      p.title.toLowerCase().includes(query.toLowerCase())
    );

    const sorted = filtered.sort((a, b) => {
      if (a[sortKey] < b[sortKey]) return sortDir === 'asc' ? -1 : 1;
      if (a[sortKey] > b[sortKey]) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

    return sorted.slice((page - 1) * size, page * size);
  }, [posts, query, category, sortKey, sortDir, page, size]);

  const handleSearch = (e) => {
    setQuery(e.target.value);
  };

  const handleCategoryChange = (e) => {
    setCategory(e.target.value);
  };

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const handlePageChange = (newPage) => {
    setPage(newPage);
  };

  const handleBack = () => {
    window.history.back();
  };

  return (
    <div className="app">
      <header className="header">
        <h1>My Blog</h1>
        <span>Posts: {posts.length}</span>
      </header>
      <main className="main">
        <div className="search">
          <input type="text" placeholder="Search..." value={query} onChange={handleSearch} />
          <select value={category} onChange={handleCategoryChange}>
            <option value="All">All</option>
            <option value="Engineering">Engineering</option>
            <option value="Design">Design</option>
            <option value="Research">Research</option>
          </select>
        </div>
        <div className="posts">
          {visiblePosts.length > 0 ? (
            visiblePosts.map(post => (
              <div key={post.id} className="post" onClick={() => window.location.href = `/post/${post.id}`}>
                <h2>{post.title}</h2>
                <span>{post.date}</span>
                <span>{post.author}</span>
                <p>{post.excerpt}</p>
                <span>{post.category}</span>
              </div>
            ))
          ) : (
            <div className="empty">No posts match</div>
          )}
        </div>
        <div className="pagination">
          {Array.from({ length: Math.ceil(posts.length / size) }, (_, i) => (
            <button key={i + 1} onClick={() => handlePageChange(i + 1)}>{i + 1}</button>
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
