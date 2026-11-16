export const CATEGORIES = ['All', 'Engineering', 'Design', 'Research'];

export const posts = [
  {
    id: 'rendering-pipeline',
    title: 'How We Rebuilt Our Rendering Pipeline',
    date: '2025-11-02',
    author: 'Maya Chen',
    category: 'Engineering',
    excerpt:
      'A deep dive into moving our page renderer from a blocking loop to a streaming architecture, and what it did to our load times.',
    body: [
      'For two years our rendering pipeline worked the same way: fetch every piece of data, build the whole page in memory, and only then send a single byte to the browser. It was simple to reason about, but as pages grew richer the time to first byte crept past a full second on slow connections. Users on phones felt it the most, staring at blank screens while the server assembled content they could have started reading much earlier.',
      'The rebuild centred on streaming. Instead of waiting for the slowest query, the server now flushes the page shell immediately and streams each section as its data resolves. We had to rethink error handling, because a failure halfway down the page can no longer be a clean 500 response. Each streamed chunk carries its own fallback, so a broken recommendations widget degrades gracefully instead of taking the whole article down with it.',
      'The results exceeded our expectations. Median time to first byte dropped from 940 ms to 120 ms, and largest contentful paint improved by 38 percent on mid-range Android devices. The lesson we keep repeating internally is that perceived performance is mostly about showing something useful early. A page that starts rendering in 120 ms feels instant, even if the last chunk arrives a second later.',
    ],
  },
  {
    id: 'typography-scale',
    title: 'Designing a Type Scale That Survives Real Content',
    date: '2025-10-18',
    author: 'Jonas Lindqvist',
    category: 'Design',
    excerpt:
      'Our carefully crafted type scale broke the moment legal added a disclaimer. Here is how we rebuilt it around real, messy content.',
    body: [
      'Every design system starts with a beautiful type scale: six harmonious sizes, a perfect ratio, specimen pages full of short Latin words. Ours lasted exactly three weeks in production. Then legal added a two-hundred-word disclaimer, marketing demanded a hero headline twice as long as any we had tested, and a German translation turned a neat button label into a thirty-character compound noun.',
      'We rebuilt the scale by collecting real content first. For two weeks we logged every string that rendered in the product, then grouped them by role: headings, body, captions, labels. The new scale has fewer sizes but explicit rules for each role, including maximum line lengths and what happens when text wraps to three lines. Crucially, every style was tested with the longest real string we had, not the shortest.',
      'The biggest change was cultural rather than technical. Designers now review new screens with a "long content" toggle that swaps in our worst-case strings. It is uncomfortable to watch a tidy layout strain under a forty-word headline, but far better to feel that discomfort in a design review than in a support ticket. A type scale is not a poster; it is a contract with content you have not met yet.',
    ],
  },
  {
    id: 'reading-habits-study',
    title: 'What 4,000 Reading Sessions Taught Us About Attention',
    date: '2025-09-27',
    author: 'Priya Raghavan',
    category: 'Research',
    excerpt:
      'We instrumented anonymised reading sessions across our blogs. The data on scroll depth and abandonment challenged several assumptions.',
    body: [
      'We analysed four thousand anonymised reading sessions across our network of blogs, tracking scroll depth, time on page, and where readers abandoned articles. The first surprise was how bimodal the behaviour was: most sessions either ended within fifteen seconds or lasted until the very end of the article. The mythical "skim the middle" reader was far rarer than we assumed.',
      'Scroll depth told a sharper story. Articles that placed a concrete example, image, or code block within the first two screenfuls retained 60 percent more readers than those that opened with three paragraphs of context-setting. Readers seem to make their stay-or-leave decision based on whether they encounter substance early, not on the total length of the piece. Long articles performed just as well as short ones, provided the opening earned its keep.',
      'We are careful about the limits of this data. Correlation is not causation, and the blogs in our network skew technical. Still, the findings have already changed our editorial guidelines: lead with the most concrete thing you have, move background material later, and stop worrying about word counts. Attention is not a fixed budget that long articles overspend; it is a series of small renewals the reader grants you, paragraph by paragraph.',
    ],
  },
  {
    id: 'css-grid-migration',
    title: 'Migrating 200 Components from Floats to Grid',
    date: '2025-08-30',
    author: 'Diego Fernández',
    category: 'Engineering',
    excerpt:
      'A practical account of modernising a legacy layout system without a big-bang rewrite, including the codemod scripts we used.',
    body: [
      'Our component library had accumulated eight years of float-based layouts, clearfix hacks, and negative margins that nobody dared touch. A full rewrite was never on the table; the library powers forty internal products. Instead we planned a gradual migration, component by component, with a strict rule that no visual change could ship without a screenshot diff proving it was pixel-identical or intentionally better.',
      'The workhorse of the migration was a codemod that recognised common float patterns and rewrote them as grid or flexbox declarations. It handled about 70 percent of cases automatically, mostly simple two-column layouts. The remaining 30 percent were the interesting ones: components that relied on floats for source-order independence, or that used clearing in ways that had no direct modern equivalent. Those we rewrote by hand, usually discovering dead code in the process.',
      'Six months later, 200 components are migrated and the library is 4,000 lines of CSS lighter. The unexpected benefit was onboarding: new engineers no longer need to learn the archaeology of our float conventions. Our advice to anyone attempting something similar is to invest in visual regression testing first. The codemod was the fun part, but the screenshot pipeline is what let us move fast without breaking forty products at once.',
    ],
  },
  {
    id: 'colour-accessibility',
    title: 'Colour Is Not a Feature: Rethinking Accessible Palettes',
    date: '2025-07-14',
    author: 'Amara Okafor',
    category: 'Design',
    excerpt:
      'We audited our palette and found eleven colour combinations that failed contrast checks. Fixing them changed how we think about colour.',
    body: [
      'Our accessibility audit began with a simple script that checked every foreground and background pairing in our stylesheet against WCAG contrast ratios. We expected a handful of failures. We found eleven, including our primary button on hover, all of our placeholder text, and the subtle grey we used for disabled states, which was so faint that many sighted users could not read it either.',
      'Fixing the failures was the easy part; the harder work was changing the process that produced them. We had been choosing colours on calibrated monitors in bright studios, then shipping them to users on dim phones in sunlight. We now test every palette decision through a checklist: contrast ratios computed automatically in CI, a simulated colour-vision-deficiency pass, and a literal step outside with a mid-range phone. The last step catches problems no tool does.',
      'The deeper shift was philosophical. We stopped treating colour as decoration that carries meaning and started treating it as one channel among several. Error states now have icons as well as red text; selected states have weight and shape changes, not just a tint. The palette that emerged is slightly bolder and, by every measure we have, more beautiful. Constraint, once again, turned out to be a better designer than taste alone.',
    ],
  },
  {
    id: 'interview-signal',
    title: 'What We Actually Learn from User Interviews',
    date: '2025-06-08',
    author: 'Sofia Marchetti',
    category: 'Research',
    excerpt:
      'After fifty interviews we reviewed our notes and found a pattern: the most valuable insights came from what users did, not what they said.',
    body: [
      'We recently reviewed notes from fifty user interviews conducted over the past year, looking for patterns in what actually influenced product decisions. The uncomfortable finding was that direct requests, the feature asks we had dutifully transcribed, almost never survived contact with further investigation. Users asked for export buttons, dashboards, and settings toggles; what they needed was usually something else entirely.',
      'The insights that did shape the roadmap came from observed behaviour. One participant, while describing a "minor annoyance", alt-tabbed through four tools to copy a single reference number, a workaround so practised she no longer noticed it. That thirty-second clip did more to prioritise our integration work than a quarter of survey data. Workarounds are the fossil record of unmet needs, and interviews are a chance to go digging.',
      'We have since changed how we run sessions. Fewer questions about what people want, more requests to show us how they did something last week. We record the screen, not just the voice, and we write up observations separately from interpretations. The gap between what people say and what they do is not dishonesty; it is just that nobody fully knows their own workflow. Our job is to watch kindly and take good notes.',
    ],
  },
];

export function formatDate(iso) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
