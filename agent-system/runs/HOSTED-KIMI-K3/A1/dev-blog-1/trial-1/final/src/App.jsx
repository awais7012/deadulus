import { useState } from 'react';
import { CATEGORIES, posts, formatDate } from './data.js';

function Header({ count }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            N
          </span>
          <span className="brand-name">The Notebook</span>
        </div>
        <span className="post-count">Posts: {count}</span>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <p className="footer-text">
          The Notebook — essays on engineering, design and research. All content
          lives in this page.
        </p>
      </div>
    </footer>
  );
}

function PostCard({ post, onOpen }) {
  return (
    <button
      type="button"
      className="card"
      onClick={() => onOpen(post.id)}
      aria-label={`Read: ${post.title}`}
    >
      <span className="card-title">{post.title}</span>
      <span className="card-meta">
        {formatDate(post.date)} · {post.author}
      </span>
      <span className="card-excerpt">{post.excerpt}</span>
      <span className="tag">{post.category}</span>
    </button>
  );
}

function IndexView({ onOpen }) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const visible = posts.filter((post) => {
    const matchesCategory = category === 'All' || post.category === category;
    const matchesQuery = q === '' || post.title.toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  });

  return (
    <>
      <h1 className="page-title">Latest posts</h1>
      <p className="page-subtitle">
        Notes and essays from our team. Filter by category or search by title.
      </p>

      <div className="controls">
        <input
          type="search"
          className="search-input"
          placeholder="Search by title…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search posts by title"
        />
        <div className="filter-row" role="group" aria-label="Filter by category">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className={
                c === category ? 'filter-btn active' : 'filter-btn'
              }
              aria-pressed={c === category}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="empty-state">
          <p className="empty-title">No posts match</p>
          <p className="empty-hint">
            Try a different category or a shorter search term.
          </p>
        </div>
      ) : (
        <div className="card-grid">
          {visible.map((post) => (
            <PostCard key={post.id} post={post} onOpen={onOpen} />
          ))}
        </div>
      )}
    </>
  );
}

function ReadingView({ post, onBack }) {
  return (
    <article className="article">
      <button type="button" className="back-btn" onClick={onBack}>
        ← Back to all posts
      </button>
      <h1 className="article-title">{post.title}</h1>
      <p className="article-meta">
        {post.author} · {formatDate(post.date)} · {post.category}
      </p>
      <div className="article-body">
        {post.body.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>
    </article>
  );
}

export default function App() {
  const [openId, setOpenId] = useState(null);
  const openPost = posts.find((p) => p.id === openId) || null;

  return (
    <div className="app">
      <Header count={posts.length} />
      <main className="main">
        <div className="container">
          {openPost ? (
            <ReadingView post={openPost} onBack={() => setOpenId(null)} />
          ) : (
            <IndexView onOpen={setOpenId} />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
