export const categories = ["All", "Engineering", "Design", "Research"];

export const posts = [
  {
    id: 1,
    title: "Shipping Features Without Fear",
    date: "2024-05-02",
    author: "Maya Chen",
    category: "Engineering",
    excerpt:
      "Feature flags, canary deploys, and small pull requests: a practical guide to releasing code continuously without waking up at 3 a.m.",
    body: [
      "Deploying to production should be boring. When releases are big and infrequent, every deploy becomes an event — and events invite anxiety. The fix is not more process; it is smaller units of change. A pull request that touches twenty files is a risk. A pull request that touches two is a conversation.",
      "Feature flags decouple deployment from release. Code can live in production for days, dark and inactive, while you validate it with internal users. When the flag flips, the feature appears instantly — and if something goes wrong, it disappears just as fast. No rollback, no hotfix branch, no panic.",
      "Start with one flag on one low-stakes feature. Wire it into your CI so flags get cleaned up after release. Within a month, your team will wonder how it ever shipped software any other way. Confidence is not a personality trait; it is an artifact of good tooling and small batches.",
    ],
  },
  {
    id: 2,
    title: "Design Systems Are Contracts",
    date: "2024-04-18",
    author: "Jonas Weber",
    category: "Design",
    excerpt:
      "A design system is not a component library — it is an agreement between design and engineering about how the product looks, feels, and behaves.",
    body: [
      "Teams often treat a design system as a folder of buttons and inputs. That framing misses the point. A design system is a contract: designers promise to compose interfaces from shared primitives, and engineers promise those primitives will behave identically everywhere they appear.",
      "The contract only works when both sides can evolve it. Version your tokens, deprecate gracefully, and write migration notes the way you would for a public API. Breaking changes in a design system are breaking changes in every product that consumes it.",
      "Measure success by adoption, not completeness. A small system that everyone uses beats an exhaustive one that everyone routes around. Ship the ten components that cover eighty percent of your screens, and let the rest earn their place.",
    ],
  },
  {
    id: 3,
    title: "What We Learned From 40 User Interviews",
    date: "2024-03-27",
    author: "Priya Nair",
    category: "Research",
    excerpt:
      "Forty interviews, three personas, and one uncomfortable truth: users did not want more features — they wanted fewer decisions.",
    body: [
      "We went into this research cycle expecting feature requests. We came out with something more valuable: a clear picture of where users hesitate. Across forty interviews, the same pattern repeated — people abandoned tasks not because a capability was missing, but because the next step was ambiguous.",
      "The most quoted line came from a participant who said, 'I just want it to know what I mean.' That is not a request for AI magic; it is a request for sensible defaults. Every choice you force on a user is a tax on their attention, and attention is the scarcest resource in any interface.",
      "Our takeaway reshaped the roadmap: fewer settings, smarter defaults, and progressive disclosure for advanced options. Research does not tell you what to build — it tells you what to stop making people think about.",
    ],
  },
  {
    id: 4,
    title: "A Field Guide to CSS Grid",
    date: "2024-02-14",
    author: "Maya Chen",
    category: "Engineering",
    excerpt:
      "Grid is the layout system CSS always deserved. Learn the mental model — tracks, lines, and areas — and stop fighting floats forever.",
    body: [
      "Most developers learn Grid by memorizing properties, then forget them a week later. The durable way to learn it is through the mental model: a grid is a set of invisible lines, and your job is to place items between those lines. Everything else — template columns, gaps, areas — is vocabulary for describing lines.",
      "Start with `grid-template-columns: repeat(auto-fit, minmax(250px, 1fr))`. That single declaration gives you a responsive card layout with no media queries. It is the highest-leverage line of CSS most teams never write, and it works in every modern browser.",
      "Reserve Flexbox for one-dimensional layouts — a row of buttons, a centered nav — and reach for Grid when both dimensions matter. The two are not competitors; they are complements. Knowing which tool fits the shape of your problem is the whole skill.",
    ],
  },
  {
    id: 5,
    title: "Typography Is the Interface",
    date: "2024-01-30",
    author: "Sofia Almeida",
    category: "Design",
    excerpt:
      "Ninety percent of web design is typography. Line length, rhythm, and hierarchy do more for usability than any color palette ever will.",
    body: [
      "Strip the color, images, and decoration from most interfaces and what remains is text. If that text is hard to read, no amount of visual polish will save the experience. Typography is not the garnish on the interface — for most products, it is the interface.",
      "Three rules cover most of the territory. Keep line length between 45 and 75 characters. Set line height generously — 1.5 to 1.7 for body text. And build hierarchy with size and weight before you reach for color, because hierarchy must survive grayscale and low vision.",
      "Test your type choices on a real phone, outdoors, at arm's length. The conference-room monitor lies to you. If the text holds up in bad conditions, it will feel effortless in good ones.",
    ],
  },
  {
    id: 6,
    title: "Benchmarking Is a Research Skill",
    date: "2023-12-11",
    author: "Priya Nair",
    category: "Research",
    excerpt:
      "A misleading benchmark is worse than no benchmark. How to design performance experiments that survive scrutiny and actually guide decisions.",
    body: [
      "Every team has a story about a benchmark that pointed the wrong way. The culprit is rarely the tool — it is the experiment design. Measuring cold starts when users experience warm ones, or testing on hardware nothing like production, produces numbers that are precise and wrong.",
      "Treat benchmarking like user research: define the question before you collect data. 'Is the new parser faster?' is not a question. 'Is p95 parse time under 16ms on a mid-range phone over 3G?' is. Specificity is what makes a result actionable.",
      "Finally, publish your methodology alongside your numbers. A benchmark without context is an opinion. A benchmark with a documented setup is evidence — and evidence is what lets the next team build on your work instead of repeating it.",
    ],
  },
];
