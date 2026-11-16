import { useState } from 'react';
import { posts, categories } from './data.js';

function Header({ count }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <span className="blog-name">The Signal Blog</span>
        <span className="post-count">Posts: {count}</span>
      </div>
    </header>
  );
}

function PostCard({ post, onOpen }) {
  return (
    <article className="card">
      <div className="card-body">
        <span className="tag">{post.category}</span>
        <h3 className="card-title">{post.title}</h3>
        <p className="card-meta">
          {post.author} · {post.date}
        </p>
        <p className="card-excerpt">{post.excerpt}</p>
        <button className="btn btn-primary" onClick={() => onOpen(post.id)}>
          Read post
        </button>
      </div>
    </article>
  );
}

function IndexView({ filtered, search, onSearch, category, onCategory, onOpen }) {
  return (
    <main className="container main-content">
      <h1 className="page-title">Latest writing</h1>
      <p className="page-subtitle">
        Notes on engineering, design and research from our team.
      </p>

      <div className="controls">
        <div className="filter-group" role="group" aria-label="Filter by category">
          {categories.map((cat) => (
            <button
              key={cat}
              className={
                cat === category ? 'chip chip-active' : 'chip'
              }
              onClick={() => onCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="search-input"
          placeholder="Search by title…"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          aria-label="Search posts by title"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="empty-state">No posts match</p>
      ) : (
        <div className="card-grid">
          {filtered.map((post) => (
            <PostCard key={post.id} post={post} onOpen={onOpen} />
          ))}
        </div>
      )}
    </main>
  );
}

function ReadingView({ post, onBack }) {
  return (
    <main className="container main-content">
      <button className="btn btn-outline back-btn" onClick={onBack}>
        ← Back to index
      </button>
      <article className="reading-view">
        <span className="tag">{post.category}</span>
        <h1 className="page-title">{post.title}</h1>
        <p className="card-meta">
          By {post.author} · {post.date}
        </p>
        {post.body.map((paragraph, i) => (
          <p key={i} className="body-paragraph">
            {paragraph}
          </p>
        ))}
      </article>
    </main>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <p>The Signal Blog — written in the open, one post at a time.</p>
      </div>
    </footer>
  );
}

export default function App() {
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [openPostId, setOpenPostId] = useState(null);

  const query = search.trim().toLowerCase();
  const filtered = posts.filter((post) => {
    const matchesCategory = category === 'All' || post.category === category;
    const matchesSearch = query === '' || post.title.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });

  const openPost = posts.find((p) => p.id === openPostId) || null;

  return (
    <div className="app">
      <Header count={posts.length} />
      {openPost ? (
        <ReadingView post={openPost} onBack={() => setOpenPostId(null)} />
      ) : (
        <IndexView
          filtered={filtered}
          search={search}
          onSearch={setSearch}
          category={category}
          onCategory={setCategory}
          onOpen={setOpenPostId}
        />
      )}
      <Footer />
    </div>
  );
}
