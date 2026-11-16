export const CATEGORIES = ['All', 'Engineering', 'Design', 'Research'];

export const posts = [
  {
    id: 'post-1',
    title: 'Shipping Features Faster with Feature Flags',
    date: '2024-03-15',
    author: 'Sarah Chen',
    category: 'Engineering',
    excerpt: 'How we reduced deployment risk and increased velocity by implementing a robust feature flag system across our microservices architecture.',
    body: [
      'Feature flags have transformed how our engineering team approaches deployment. By decoupling deployment from release, we can merge code into main daily without fear of breaking production. This shift has reduced our mean time to recovery from hours to minutes.',
      'The implementation wasn\'t without challenges. We had to establish clear naming conventions, automate flag cleanup, and train the team on when to use flags versus when to ship directly. The key was treating flags as technical debt with explicit expiration dates.',
      'Today, over 80% of our new features launch behind flags. This allows us to gather real user feedback, run A/B tests, and gradually roll out changes. The result is a more stable product and a more confident engineering team.'
    ]
  },
  {
    id: 'post-2',
    title: 'The Psychology of Color in User Interfaces',
    date: '2024-03-10',
    author: 'Marcus Webb',
    category: 'Design',
    excerpt: 'Exploring how color choices influence user behavior, emotional responses, and accessibility in modern web applications.',
    body: [
      'Color is one of the most powerful tools in a designer\'s arsenal. It can guide attention, convey meaning, and evoke emotion. But with great power comes great responsibility—poor color choices can confuse users and create accessibility barriers.',
      'Our research shows that users form opinions about a website within 50 milliseconds, and color plays a significant role in that first impression. Warm colors like orange and red can create urgency, while cool blues and greens promote trust and calm.',
      'Accessibility must be at the forefront of color decisions. We now test all color combinations against WCAG contrast requirements and use tools to simulate color blindness. The result is interfaces that are both beautiful and inclusive.'
    ]
  },
  {
    id: 'post-3',
    title: 'Understanding User Intent Through Search Analytics',
    date: '2024-03-05',
    author: 'Dr. Emily Rodriguez',
    category: 'Research',
    excerpt: 'A deep dive into how search query analysis reveals user needs, pain points, and opportunities for product improvement.',
    body: [
      'Search analytics provide an unfiltered window into user intent. Unlike surveys or interviews, search queries represent what users actually want in the moment they want it. This data has become central to our product development process.',
      'We analyzed over 100,000 search queries from the past year and identified three distinct patterns: navigational searches for specific features, informational searches for how-to guidance, and problem-focused searches indicating pain points.',
      'The insights led to concrete changes: we improved our onboarding flow, created targeted help documentation, and prioritized three new features based on unmet needs. Search data now informs every product decision we make.'
    ]
  },
  {
    id: 'post-4',
    title: 'Building a Scalable Design System from Scratch',
    date: '2024-02-28',
    author: 'Jessica Park',
    category: 'Design',
    excerpt: 'Lessons learned from creating a comprehensive design system that serves 12 product teams and over 200 designers and engineers.',
    body: [
      'When we started building our design system two years ago, we had no idea it would become the foundation for every product we ship. The journey from scattered components to a unified system taught us valuable lessons about collaboration and governance.',
      'The technical implementation was only half the battle. We spent equal time on documentation, contribution guidelines, and building a community around the system. Regular office hours and a dedicated Slack channel helped teams adopt and contribute back.',
      'Today, our design system includes 150+ components, comprehensive usage guidelines, and automated testing. New team members can ship consistent, accessible interfaces from day one. The investment has paid for itself many times over.'
    ]
  },
  {
    id: 'post-5',
    title: 'Optimizing Database Queries for Million-Row Tables',
    date: '2024-02-20',
    author: 'David Kim',
    category: 'Engineering',
    excerpt: 'Practical techniques for improving query performance, from indexing strategies to query restructuring and caching layers.',
    body: [
      'Database performance issues rarely announce themselves gradually. One day your queries are fast; the next, they\'re timing out. We learned this the hard way when our user analytics dashboard ground to a halt as tables grew past ten million rows.',
      'Our optimization journey started with proper indexing. We analyzed slow query logs, identified missing indexes, and restructured queries to use covering indexes where possible. This alone improved performance by 10x for our most common queries.',
      'For the remaining bottlenecks, we implemented a multi-layer caching strategy and moved expensive aggregations to background jobs. The dashboard now loads in under two seconds, and we have monitoring in place to catch performance regressions early.'
    ]
  },
  {
    id: 'post-6',
    title: 'Remote Work Culture: Building Connection Across Time Zones',
    date: '2024-02-12',
    author: 'Dr. Emily Rodriguez',
    category: 'Research',
    excerpt: 'Findings from our year-long study on remote team dynamics, communication patterns, and strategies for maintaining culture.',
    body: [
      'When our company went fully remote in 2020, we worried about losing the spontaneous interactions that fueled innovation. Our research team spent a year studying how remote work affected collaboration, creativity, and employee wellbeing.',
      'The data revealed surprising insights. While scheduled meetings increased by 40%, actual collaboration time decreased. Employees reported feeling more productive but less connected. The "water cooler effect" was real, and its absence had measurable impacts.',
      'Based on these findings, we implemented structured informal time: virtual coffee chats, async video updates, and quarterly in-person offsites. Employee satisfaction scores have since recovered to pre-remote levels, and we\'ve maintained the productivity gains.'
    ]
  }
];
