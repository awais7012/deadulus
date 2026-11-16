import { useState } from 'react';
import { posts, CATEGORIES } from './data';

function App() {
  const [selectedPost, setSelectedPost] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPosts = posts.filter(post => {
    const matchesCategory = categoryFilter === 'All' || post.category === categoryFilter;
    const matchesSearch = post.title.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handlePostClick = (post) => {
    setSelectedPost(post);
    window.scrollTo(0, 0);
  };

  const handleBack = () => {
    setSelectedPost(null);
  };

  if (selectedPost) {
    return (
      <div className="app">
        <header className="header">
          <div className="container">
            <h1 className="blog-name">DevBlog</h1>
            <p className="post-count">Posts: {posts.length}</p>
          </div>
        </header>

        <main className="main">
          <div className="container">
            <button className="back-button" onClick={handleBack}>
              ← Back to posts
            </button>
            
            <article className="post-detail">
              <div className="post-detail-header">
                <span className="category-tag">{selectedPost.category}</span>
                <h1 className="post-detail-title">{selectedPost.title}</h1>
                <div className="post-detail-meta">
                  <span className="author">{selectedPost.author}</span>
                  <span className="date">{selectedPost.date}</span>
                </div>
              </div>
              
              <div className="post-detail-body">
                {selectedPost.body.map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
              </div>
            </article>
          </div>
        </main>

        <footer className="footer">
          <div className="container">
            <p>&copy; 2024 DevBlog. All rights reserved.</p>
          </div>
        </footer>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div className="container">
          <h1 className="blog-name">DevBlog</h1>
          <p className="post-count">Posts: {posts.length}</p>
        </div>
      </header>

      <main className="main">
        <div className="container">
          <div className="filters">
            <div className="search-box">
              <input
                type="text"
                placeholder="Search posts by title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input"
              />
            </div>
            
            <div className="category-filters">
              {CATEGORIES.map(category => (
                <button
                  key={category}
                  className={`filter-button ${categoryFilter === category ? 'active' : ''}`}
                  onClick={() => setCategoryFilter(category)}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>

          {filteredPosts.length === 0 ? (
            <div className="no-results">
              <p>No posts match</p>
            </div>
          ) : (
            <div className="posts-grid">
              {filteredPosts.map(post => (
                <article
                  key={post.id}
                  className="post-card"
                  onClick={() => handlePostClick(post)}
                >
                  <div className="post-card-header">
                    <span className="category-tag">{post.category}</span>
                    <h2 className="post-title">{post.title}</h2>
                  </div>
                  
                  <p className="post-excerpt">{post.excerpt}</p>
                  
                  <div className="post-meta">
                    <span className="author">{post.author}</span>
                    <span className="date">{post.date}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="footer">
        <div className="container">
          <p>&copy; 2024 DevBlog. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
