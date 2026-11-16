export const categories = ['All', 'Engineering', 'Design', 'Research'];

export const posts = [
  {
    id: 'post-1',
    title: 'Shipping Smaller Bundles Without Losing Features',
    date: 'March 4, 2025',
    author: 'Maya Chen',
    category: 'Engineering',
    excerpt:
      'How we cut our initial JavaScript payload by 40% through route-level code splitting, dependency audits, and a stricter budget in CI.',
    body: [
      'When our Lighthouse scores started slipping last quarter, the first suspect was bundle size. A quick analysis showed that nearly half of the JavaScript we shipped on the landing page was never executed during the first visit. We were paying the parse and compile cost for features most visitors never touched, and the bill came due on every cold load over a mobile connection.',
      'The fix was not one big change but a series of small, boring ones. We enabled route-level code splitting so each page only loads its own code, audited our dependencies for duplicates and abandoned libraries, and replaced two heavy utility packages with a few lines of native code. Each change was small enough to review in minutes, but together they removed over 300 kilobytes from the critical path.',
      'To keep the wins from eroding, we added a bundle budget check to CI. Any pull request that grows the entry chunk by more than five kilobytes fails the build with a report showing exactly which import caused the growth. Budgets turn performance from a periodic cleanup project into a daily habit, and our scores have held steady ever since.',
    ],
  },
  {
    id: 'post-2',
    title: 'Designing Empty States That Actually Help',
    date: 'February 18, 2025',
    author: 'Jonas Weber',
    category: 'Design',
    excerpt:
      'Empty states are the first thing new users see. Here is how we turned ours from dead ends into quiet onboarding moments.',
    body: [
      'Every product has empty states: the blank dashboard before the first project, the quiet inbox before the first message. For a long time we treated them as edge cases, showing a grey icon and a shrug of a sentence. Then we watched a new user sign up, land on an empty screen, and leave within thirty seconds. The emptiest screens were doing the heaviest lifting, and they were failing.',
      'We rewrote each empty state around three questions: what is this space for, what can the user do right now, and what will it look like once it is full. The blank dashboard now shows a sample layout with a single clear action. The empty inbox explains what arrives there and offers a shortcut to send the first message. Each state ends with one primary button, never more than two choices.',
      'The results were modest but real. Activation on the dashboard flow rose by nine percent, and support tickets asking "where do I start" dropped noticeably. The lesson generalizes: an empty state is not the absence of content, it is a piece of content with a job to do.',
    ],
  },
  {
    id: 'post-3',
    title: 'What We Learned From 200 User Interviews',
    date: 'February 2, 2025',
    author: 'Priya Nair',
    category: 'Research',
    excerpt:
      'Two hundred conversations later, the patterns were clear: users do not want more features, they want fewer surprises.',
    body: [
      'Over the past year we sat down with two hundred users across four continents, from first-week newcomers to admins managing thousands of seats. We asked them to walk us through their last real session, screen by screen, and to narrate what they expected at each step. The transcripts filled a wall, but the themes that emerged were remarkably consistent.',
      'The strongest pattern was not a request for new capabilities. It was frustration with unpredictability: buttons that moved between releases, defaults that changed without notice, and notifications that arrived without context. Users described a low-grade vigilance, double-checking things they felt they should be able to trust. Every surprise, even a small one, taxed their confidence in the whole product.',
      'We now evaluate proposals against a simple question: does this add a capability, or does it remove a surprise? When the answer is the latter, it usually wins. Features can be copied by competitors in a quarter; the feeling that a product behaves exactly as expected is much harder to replicate, and much harder to lose once earned.',
    ],
  },
  {
    id: 'post-4',
    title: 'A Field Guide to Flaky Tests',
    date: 'January 21, 2025',
    author: 'Maya Chen',
    category: 'Engineering',
    excerpt:
      'Flaky tests erode trust in the whole suite. A practical taxonomy of the five most common causes and how we fixed each one.',
    body: [
      'A test that fails once in fifty runs is worse than no test at all. It trains the team to click "re-run" without reading, and soon real regressions slip through behind a wall of shrugged-off red builds. After one too many false alarms, we spent a sprint cataloguing every flaky test in our suite and sorting them by root cause.',
      'Five causes accounted for almost everything: reliance on wall-clock time, shared state between tests, unordered asynchronous assertions, fixed ports colliding in parallel runs, and animations that had not finished when the assertion fired. Each had a mechanical fix — fake timers, proper test isolation, polling assertions, dynamic ports, and disabling animation in the test environment. None required heroics.',
      'The harder part was cultural. We made flakiness a first-class metric, visible on the team dashboard next to coverage, and gave fixing a flaky test the same priority as fixing a failing one. Six months later the suite runs green on the first attempt over 99% of the time, and a red build once again means something is actually wrong.',
    ],
  },
  {
    id: 'post-5',
    title: 'Typography Is the Interface',
    date: 'January 7, 2025',
    author: 'Jonas Weber',
    category: 'Design',
    excerpt:
      'Before colour, before illustration, before motion: most of what users read is type. Notes on building a type scale that carries the product.',
    body: [
      'Strip the colour, icons, and imagery from almost any interface and what remains is text. Users read their way through our products, which makes typography less a decorative choice and more the load-bearing structure of the experience. Yet type decisions are often made early, casually, and never revisited.',
      'We rebuilt our scale from the reading experience outward. Body text sits at sixteen pixels with a line height of 1.6, headings tighten to 1.2, and every size on the scale is a deliberate step rather than an ad-hoc tweak. We limited ourselves to three weights and one family, because every additional font is another decision a future designer has to make under deadline.',
      'The payoff shows up in places we did not expect. Support screenshots are easier to read. Long-form settings pages feel calmer. And because the scale is a small set of named steps, design reviews shifted from arguing about pixel values to arguing about hierarchy — which is the argument that actually matters.',
    ],
  },
  {
    id: 'post-6',
    title: 'Running Research With a Team of Three',
    date: 'December 10, 2024',
    author: 'Priya Nair',
    category: 'Research',
    excerpt:
      'You do not need a research department to learn from users. A lightweight weekly cadence that fits inside a small product team.',
    body: [
      'Small teams often skip research because the textbook version looks expensive: recruitment agencies, lab sessions, weeks of synthesis. We could not afford that, so we built a smaller machine. Every week, one of us runs three thirty-minute calls with users pulled from a standing opt-in list, while the other two take notes in a shared document.',
      'The format is deliberately plain. We ask participants to share their screen and complete one real task from their own work, then we ask them to explain the moments where they hesitated. No scripts longer than five questions, no leading prompts. The constraint of three sessions a week forces us to act on findings quickly instead of hoarding them for a quarterly report.',
      'After a year of this cadence we have a searchable archive of over a hundred and fifty sessions, and more importantly, a team reflex: nobody argues about what users want for long, because the next round of calls is never more than a few days away. Small research done continuously beats large research done once.',
    ],
  },
];
