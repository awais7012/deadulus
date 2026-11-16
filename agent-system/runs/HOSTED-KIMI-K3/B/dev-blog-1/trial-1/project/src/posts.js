export const categories = ["All", "Engineering", "Design", "Research"];

export const posts = [
  {
    id: 1,
    title: "Shipping Features Without Fear",
    date: "March 4, 2025",
    author: "Maya Chen",
    category: "Engineering",
    excerpt:
      "Feature flags, canary releases, and small pull requests: a practical guide to deploying to production every day without the anxiety.",
    body: [
      "Deploying to production used to be a weekly ceremony involving a change request, a rollback plan, and a room full of nervous engineers. Over the past year our team moved to daily deploys, and the single biggest enabler was not tooling — it was batch size. Small pull requests are easier to review, easier to test, and dramatically easier to roll back when something goes wrong.",
      "Feature flags changed how we think about 'done'. Code can be merged and deployed long before it is visible to users, which decouples release risk from deployment risk. We pair every flag with an owner and an expiry date, so flags never linger long enough to become technical debt. A flag without an expiry date is just an if-statement with extra steps.",
      "Canary releases round out the strategy. By routing one percent of traffic to a new build and watching error rates for fifteen minutes, we catch the vast majority of regressions before they reach real users. The result is a team that ships on a Tuesday afternoon with the same confidence it once reserved for a carefully scheduled Sunday morning maintenance window.",
    ],
  },
  {
    id: 2,
    title: "Design Systems Are Products, Not Projects",
    date: "February 18, 2025",
    author: "Jonas Weber",
    category: "Design",
    excerpt:
      "Treating your design system like a product — with users, a roadmap, and support — is the difference between adoption and abandonment.",
    body: [
      "Most design systems fail quietly. A team spends six months building a beautiful component library, announces it at an all-hands meeting, and then watches as product teams continue to ship one-off buttons and custom modals. The problem is rarely the quality of the components. The problem is that the system was treated as a project with an end date rather than a product with users.",
      "Products have users, and users have needs. For a design system, the users are the engineers and designers who build with it every day. That means doing user research: sitting with product teams, watching them struggle with your documentation, and learning which components they avoid and why. It means having a roadmap that prioritizes their pain over your aesthetic preferences.",
      "It also means support. A design system without a Slack channel, office hours, and a clear contribution model will fossilize. The teams that succeed treat every question as a signal — either the documentation is unclear, the API is awkward, or the component is missing a variant. Answer the question, then fix the root cause. That loop, repeated for years, is what a design system actually is.",
    ],
  },
  {
    id: 3,
    title: "What We Learned From 200 User Interviews",
    date: "February 2, 2025",
    author: "Priya Nair",
    category: "Research",
    excerpt:
      "Two hundred interviews later, the patterns are clear: users don't read, they scan; they don't explore, they guess; and they blame themselves.",
    body: [
      "Over the past eighteen months our research team conducted two hundred moderated interviews across four product lines. We went in expecting to collect feature requests. We came out with something more valuable: a clear picture of how people actually behave when they sit down in front of software they did not build.",
      "The first pattern is that nobody reads. Users scan for the first plausible action and take it, a behavior researchers call satisficing. Long onboarding tours, careful empty-state copy, and detailed error messages are mostly invisible. What works is making the correct action the most visually obvious thing on the screen, and making recovery from the wrong action cheap.",
      "The second pattern is emotional: when something goes wrong, users overwhelmingly blame themselves. They apologize to the interviewer for not understanding the interface. This is a trap for product teams, because self-blaming users do not file bug reports — they quietly churn. The lesson is that silence from your user base is not satisfaction. If you want the truth, you have to go watch people work.",
    ],
  },
  {
    id: 4,
    title: "The Hidden Cost of Microservices",
    date: "January 21, 2025",
    author: "Maya Chen",
    category: "Engineering",
    excerpt:
      "Distributed systems trade code complexity for operational complexity. Before you split the monolith, make sure you can afford the exchange rate.",
    body: [
      "Microservices are usually sold as a way to move faster: independent teams, independent deploys, independent scaling. All of that is real, but it comes with an invoice that arrives later. Every service boundary is a network call, a serialization format, a versioning problem, and a failure mode that did not exist when the code lived in one process.",
      "The operational burden is the part teams underestimate. A monolith needs one pipeline, one set of dashboards, and one on-call rotation. Thirty services need thirty of everything, plus distributed tracing just to answer the question 'why is checkout slow'. Organizations adopt microservices to decouple teams and then discover they need a platform team — sometimes several — just to keep the decoupling working.",
      "None of this means microservices are wrong. It means they are an organizational tool, not a technical default. If your bottleneck is that fifty engineers cannot safely edit the same codebase, service boundaries help. If your bottleneck is that the codebase is messy, splitting it into thirty messy codebases connected by HTTP will not save you. Start with a modular monolith, and let real scaling pain — not conference talks — tell you when to split.",
    ],
  },
  {
    id: 5,
    title: "Typography Is the Interface",
    date: "January 7, 2025",
    author: "Sofia Almeida",
    category: "Design",
    excerpt:
      "Ninety percent of web design is text. Line length, line height, and hierarchy do more for usability than any color palette ever will.",
    body: [
      "If you stripped the colors, icons, and illustrations from most interfaces, what remained would be text — and for many products, almost nothing would be lost. Text is how users navigate, how they understand state, and how they recover from errors. Yet typography is often the last thing teams think about, inherited from a framework default and never revisited.",
      "The fundamentals are unglamorous but decisive. Line length between 45 and 75 characters keeps the eye from getting lost. Line height around 1.5 gives paragraphs room to breathe. A clear size hierarchy — where a heading is unmistakably a heading — lets users scan instead of read, which is all they were ever going to do. Get these three things right and the interface feels designed even before a single color is chosen.",
      "The hardest part is restraint. Every weight, size, and style you add is a decision the reader's eye has to process. The best typographic systems use one or two families and a small, consistent scale. When everything is emphasized, nothing is. When the hierarchy is honest, users stop noticing the typography entirely — which is exactly the point.",
    ],
  },
  {
    id: 6,
    title: "A/B Tests Won't Save a Bad Idea",
    date: "December 12, 2024",
    author: "Priya Nair",
    category: "Research",
    excerpt:
      "Experimentation is a powerful tool for optimization and a terrible tool for strategy. Here's how to tell the difference before you waste a quarter.",
    body: [
      "A/B testing has a seductive promise: stop arguing in meetings and let the data decide. For the right class of problem, it delivers. Button copy, pricing page layouts, onboarding step order — these are local optimizations with measurable outcomes, and experiments settle them quickly and objectively.",
      "The trouble starts when teams use experiments to avoid making strategic decisions. Testing five variations of a feature nobody asked for will tell you which variation fails least; it will not tell you that the feature should not exist. Experiments measure the difference between options you ship. They are silent about the options you never built, which is where strategy lives.",
      "The healthiest teams we studied use a simple rule: qualitative research generates hypotheses, experiments validate them. Interviews and observation tell you what problem is worth solving; A/B tests tell you whether your solution actually solves it. Skipping the first step turns your experimentation program into a very expensive random number generator with a statistics dashboard attached.",
    ],
  },
];
