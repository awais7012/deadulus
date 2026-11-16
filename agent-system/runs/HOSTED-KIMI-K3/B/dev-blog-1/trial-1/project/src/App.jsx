import { useState } from "react";
import { posts, categories } from "./posts.js";
import "./App.css";

function Header({ count }) {
  return (
    <header className="site-header">
      <h1 className="site-name">The Dev Journal</h1>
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

  const visible = posts.filter((post) => {
    const matchesCategory = category === "All" || post.category === category;
    const matchesQuery = post.title
      .toLowerCase()
      .includes(query.trim().toLowerCase());
    return matchesCategory && matchesQuery;
  });

  return (
    <>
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

      {visible.length === 0 ? (
        <p className="empty">No posts match</p>
      ) : (
        <div className="grid">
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
    <article className="reading-view">
      <button className="back-btn" onClick={onBack}>
        ← Back
      </button>
      <span className={`tag tag-${post.category.toLowerCase()}`}>
        {post.category}
      </span>
      <h1 className="reading-title">{post.title}</h1>
      <p className="reading-meta">
        By {post.author} · <time>{post.date}</time>
      </p>
      {post.body.map((paragraph, i) => (
        <p key={i} className="reading-paragraph">
          {paragraph}
        </p>
      ))}
      <button className="back-btn" onClick={onBack}>
        ← Back
      </button>
    </article>
  );
}

export default function App() {
  const [openPostId, setOpenPostId] = useState(null);
  const openPost = posts.find((p) => p.id === openPostId) || null;

  const handleOpen = (id) => {
    setOpenPostId(id);
    window.scrollTo(0, 0);
  };

  const handleBack = () => {
    setOpenPostId(null);
    window.scrollTo(0, 0);
  };

  return (
    <div className="page">
      <Header count={posts.length} />
      <main className="content">
        {openPost ? (
          <ReadingView post={openPost} onBack={handleBack} />
        ) : (
          <IndexView onOpen={handleOpen} />
        )}
      </main>
    </div>
  );
}
