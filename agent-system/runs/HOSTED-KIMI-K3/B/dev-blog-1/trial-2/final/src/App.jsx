import { useMemo, useState } from "react";
import "./App.css";

const POSTS = [
  {
    id: 1,
    title: "Designing a Tiny State Machine",
    date: "2026-01-12",
    author: "Ava Chen",
    category: "Engineering",
    excerpt:
      "A practical walkthrough of modeling UI states explicitly, reducing impossible states, and keeping components predictable.",
    body: [
      "State machines are often associated with complex systems, but they are just as useful in small interfaces. The core idea is simple: define the states your UI can be in, define the events that can happen, and define the transitions between them. When you do this, you stop relying on scattered boolean flags and start making behavior explicit.",
      "A good first step is to write down the states you actually need. For example, a form might be idle, submitting, succeeded, or failed. Once those states exist, it becomes easier to see which UI elements should be visible and which actions should be allowed. This also helps prevent bugs like showing a success message while a request is still in flight.",
      "The biggest benefit is clarity. When a bug appears, you can ask: what state were we in, what event occurred, and what transition should have happened? That question is much easier to answer than digging through a pile of conditional rendering. Even a tiny state machine can make a component feel calmer and more reliable."
    ]
  },
  {
    id: 2,
    title: "A Checklist for Accessible Forms",
    date: "2026-01-28",
    author: "Marco Ruiz",
    category: "Design",
    excerpt:
      "Labels, focus states, error messaging, and keyboard flow—small improvements that make forms feel effortless for everyone.",
    body: [
      "Accessible forms start with the basics: every input needs a label, and the label should be programmatically associated with the field. Placeholders are not labels. They disappear as soon as someone starts typing, and they often fail contrast requirements. A visible label makes the form easier to scan and easier to complete.",
      "Next, consider focus and keyboard behavior. Users should be able to tab through the form in a logical order, and the focused element should be clearly visible. If you use custom controls, make sure they behave like native ones: they should be reachable by keyboard, respond to Enter and Space appropriately, and expose their state to assistive technology.",
      "Finally, treat error messages as part of the design, not an afterthought. Put errors near the fields they describe, use clear language, and avoid relying on color alone. When a submission fails, summarize what went wrong and move focus to the summary so screen reader users do not miss it. These details add up to a form that feels respectful."
    ]
  },
  {
    id: 3,
    title: "What We Learned from 50 User Interviews",
    date: "2026-02-03",
    author: "Priya Nair",
    category: "Research",
    excerpt:
      "Patterns that emerged across dozens of conversations: what people ask for, what they actually do, and where they get stuck.",
    body: [
      "After fifty interviews, the biggest lesson is that people rarely describe their problems in product terms. They describe moments: a deadline, a confusing screen, a workaround they invented. When you listen for those moments, you start to see the real shape of the problem. The best insights often come from stories, not feature requests.",
      "Another pattern is the gap between what people say and what they do. Many participants claimed they wanted more settings, but their behavior showed they wanted fewer decisions. They wanted sensible defaults and a clear path forward. This is why observation matters: watching someone complete a task can reveal friction that never comes up in conversation.",
      "Finally, small points of confusion repeated across interviews are usually worth fixing first. If ten people hesitate at the same step, that hesitation is a signal. You do not need a perfect solution to make progress. A clearer label, a better empty state, or a more forgiving flow can remove a surprising amount of pain."
    ]
  },
  {
    id: 4,
    title: "Shipping Faster with Feature Flags",
    date: "2026-02-14",
    author: "Jonas Meyer",
    category: "Engineering",
    excerpt:
      "How to roll out changes gradually, reduce deployment risk, and keep your main branch releasable without long-lived branches.",
    body: [
      "Feature flags let you separate deployment from release. You can merge code early, deploy it safely, and turn features on when you are ready. This reduces the pressure of big-bang releases and makes it easier to keep your main branch in a releasable state. The key is to treat flags as a temporary tool, not a permanent architecture.",
      "A practical approach is to start with a simple flag system: a boolean in configuration, a per-user override, and a clear naming convention. Use flags to gate new UI, new endpoints, or risky refactors. Then roll out gradually—first to internal users, then to a small percentage, then to everyone. If something goes wrong, you can turn the flag off without rolling back the entire deployment.",
      "The hidden cost of feature flags is complexity. Every flag adds a branch in behavior, and old flags can accumulate. To keep things healthy, track flags in one place, assign owners, and remove them once the rollout is complete. A flag that never gets cleaned up becomes technical debt with a friendly name."
    ]
  },
  {
    id: 5,
    title: "Typography Tweaks That Improve Readability",
    date: "2026-02-21",
    author: "Sofia Rossi",
    category: "Design",
    excerpt:
      "Line length, spacing, and hierarchy: subtle changes that make long-form reading feel lighter on both mobile and desktop.",
    body: [
      "Readable typography is mostly about constraints. On the web, long lines are tiring, so aim for a comfortable measure—often around 60 to 75 characters for body text. On mobile, that happens naturally, but on desktop you may need a max-width. This one change can make a page feel instantly more readable.",
      "Spacing matters as much as font choice. Line-height should give the text room to breathe, and paragraph spacing should clearly separate ideas. If everything is evenly spaced, the page becomes a wall of text. A simple hierarchy—clear headings, consistent body size, and predictable spacing—helps readers scan and then settle in.",
      "Finally, pay attention to contrast and weight. Light gray text might look elegant, but it can be hard to read, especially on small screens. Use a body color with strong contrast, and reserve lighter colors for metadata. Small typographic decisions compound, and the result is a reading experience that feels calm and intentional."
    ]
  },
  {
    id: 6,
    title: "A Lightweight Approach to Usability Testing",
    date: "2026-03-02",
    author: "Daniel Kim",
    category: "Research",
    excerpt:
      "You do not need a lab to learn something useful. A simple script, a few tasks, and five participants can reveal major issues.",
    body: [
      "Usability testing does not have to be a big production. A lightweight session can be as simple as a short script, a prototype, and a few realistic tasks. The goal is not to prove that a design is good; it is to find where people struggle. Even five participants can surface patterns, especially when the tasks reflect real goals.",
      "Start by writing tasks that are concrete and outcome-based. Instead of asking someone to explore a page, ask them to accomplish something: find a setting, complete a purchase, or compare two options. Then watch and listen. Encourage participants to think aloud, and resist the urge to explain the interface. Silence is often where the learning happens.",
      "After the sessions, look for repeated friction. One person getting lost might be an outlier; three people hesitating at the same step is a pattern. Capture issues as observations, not opinions, and rank them by severity. Lightweight testing works because it is repeatable: you can run it often, learn quickly, and improve the product in small steps."
    ]
  }
];

const CATEGORIES = ["All", "Engineering", "Design", "Research"];

function formatDate(iso) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

export default function App() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [selectedPostId, setSelectedPostId] = useState(null);

  const selectedPost = useMemo(
    () => POSTS.find((p) => p.id === selectedPostId) || null,
    [selectedPostId]
  );

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return POSTS.filter((p) => {
      const matchesCategory =
        activeCategory === "All" ? true : p.category === activeCategory;
      const matchesQuery = q.length === 0 ? true : p.title.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [activeCategory, query]);

  function openPost(id) {
    setSelectedPostId(id);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function goBack() {
    setSelectedPostId(null);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  return (
    <div className="page">
      <header className="header">
        <div className="headerInner">
          <div>
            <h1 className="blogName">Field Notes</h1>
            <p className="postCount">Posts: {POSTS.length}</p>
          </div>

          {selectedPost ? (
            <button className="backButton" onClick={goBack}>
              ← Back
            </button>
          ) : null}
        </div>
      </header>

      <main className="main">
        {selectedPost ? (
          <article className="reader">
            <h2 className="readerTitle">{selectedPost.title}</h2>
            <p className="readerMeta">
              <span className="readerAuthor">{selectedPost.author}</span>
              <span className="dot">•</span>
              <time dateTime={selectedPost.date}>{formatDate(selectedPost.date)}</time>
              <span className="dot">•</span>
              <span className="tag">{selectedPost.category}</span>
            </p>

            {selectedPost.body.map((para, idx) => (
              <p className="paragraph" key={idx}>
                {para}
              </p>
            ))}
          </article>
        ) : (
          <>
            <section className="controls" aria-label="Filters">
              <div className="categoryRow" role="group" aria-label="Category filter">
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    className={
                      c === activeCategory ? "chip chipActive" : "chip"
                    }
                    onClick={() => setActiveCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <label className="searchLabel">
                <span className="srOnly">Search by title</span>
                <input
                  className="searchInput"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by title…"
                  type="search"
                />
              </label>
            </section>

            {filteredPosts.length === 0 ? (
              <p className="emptyState">No posts match</p>
            ) : (
              <section className="grid" aria-label="Posts">
                {filteredPosts.map((p) => (
                  <button
                    key={p.id}
                    className="card"
                    onClick={() => openPost(p.id)}
                  >
                    <div className="cardTop">
                      <h3 className="cardTitle">{p.title}</h3>
                      <span className="tag">{p.category}</span>
                    </div>
                    <p className="cardMeta">
                      <time dateTime={p.date}>{formatDate(p.date)}</time>
                      <span className="dot">•</span>
                      <span>{p.author}</span>
                    </p>
                    <p className="excerpt">{p.excerpt}</p>
                  </button>
                ))}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
