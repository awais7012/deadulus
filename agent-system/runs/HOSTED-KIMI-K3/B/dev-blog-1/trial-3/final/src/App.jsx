import { useState } from "react";
import { posts, categories } from "./posts";
import "./App.css";

function Header({ count }) {
  return (
    <header className="site-header">
      <h1 className="site-title">The Dev Journal</h1>
      <p className="post-count">Posts: {count}</p>
    </header>
  );
}

function PostCard({ post, onOpen }) {
  return (
    <article
      className="card"
      onClick={() => onOpen(post.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(post.id);
        }
      }}
    >
      <div className="card-top">
        <span className={`tag tag-${post.category.toLowerCase()}`}>
          {post.category}
        </span>
        <time className="card-date">{post.date}</time>
      </div>
      <h2 className="card-title">{post.title}</h2>
      <p className="card-excerpt">{post.excerpt}</p>
      <p className="card-author">By {post.author}</p>
    </article>
  );
}

function IndexView({ onOpen }) {
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");

  const filtered = posts.filter((post) => {
    const matchesCategory =
      category === "All" || post.category === category;
    const matchesQuery = post.title
      .toLowerCase()
      .includes(query.trim().toLowerCase());
    return matchesCategory && matchesQuery;
  });

  return (
    <>
      <Header count={posts.length} />

      <div className="controls">
        <div className="filters" role="group" aria-label="Filter by category">
          {categories.map((cat) => (
            <button
              key={cat}
              className={`filter-btn ${category === cat ? "active" : ""}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        <input
          type="search"
          className="search"
          placeholder="Search by title…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search posts by title"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="empty">No posts match</p>
      ) : (
        <main className="grid">
          {filtered.map((post) => (
            <PostCard key={post.id} post={post} onOpen={onOpen} />
          ))}
        </main>
      )}
    </>
  );
}

function ReadingView({ post, onBack }) {
  return (
    <main className="reader">
      <button className="back-btn" onClick={onBack}>
        ← Back
      </button>
      <span className={`tag tag-${post.category.toLowerCase()}`}>
        {post.category}
      </span>
      <h1 className="reader-title">{post.title}</h1>
      <p className="reader-meta">
        By {post.author} · <time>{post.date}</time>
      </p>
      {post.body.map((paragraph, i) => (
        <p key={i} className="reader-paragraph">
          {paragraph}
        </p>
      ))}
      <button className="back-btn" onClick={onBack}>
        ← Back
      </button>
    </main>
  );
}

export default function App() {
  const [openId, setOpenId] = useState(null);
  const openPost = posts.find((p) => p.id === openId);

  return (
    <div className="app">
      {openPost ? (
        <ReadingView post={openPost} onBack={() => setOpenId(null)} />
      ) : (
        <IndexView onOpen={setOpenId} />
      )}
    </div>
  );
}
