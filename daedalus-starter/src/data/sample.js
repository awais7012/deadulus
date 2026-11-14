// Daedalus 2.0 — sample data (CONTROLLED zone: shape matters, values are demo content).
//
// Every record carries a stable `id` and only primitive fields. Generated apps either use these
// shapes or define their own in `src/data/` — the manifest's examples show the expected props.

export const products = [
  { id: 'p1', name: 'Ethiopian Roast', category: 'Coffee', price: 14.5, compareAt: 18, stock: 12, emoji: '☕️', hue: 24 },
  { id: 'p2', name: 'Colombian Roast', category: 'Coffee', price: 12.0, stock: 30, emoji: '☕️', hue: 32 },
  { id: 'p3', name: 'Ceramic Pour-Over', category: 'Equipment', price: 38.0, stock: 4, emoji: '🫖', hue: 205 },
  { id: 'p4', name: 'Burr Grinder', category: 'Equipment', price: 89.0, compareAt: 109, stock: 6, emoji: '⚙️', hue: 210 },
  { id: 'p5', name: 'Reusable Filter', category: 'Equipment', price: 9.5, stock: 0, emoji: '🧵', hue: 150 },
  { id: 'p6', name: 'House Blend 1kg', category: 'Coffee', price: 26.0, stock: 18, emoji: '📦', hue: 12 },
  { id: 'p7', name: 'Travel Mug', category: 'Lifestyle', price: 21.0, stock: 25, emoji: '🥤', hue: 265 },
  { id: 'p8', name: 'Cupping Set', category: 'Lifestyle', price: 45.0, stock: 3, emoji: '🥣', hue: 300 },
]

export const tasks = [
  { id: 't1', title: 'Draft the research protocol', done: true, priority: 'high', owner: 'Ayesha' },
  { id: 't2', title: 'Collect baseline A1 runs', done: true, priority: 'high', owner: 'Bilal' },
  { id: 't3', title: 'Build the component library', done: false, priority: 'high', owner: 'Ayesha' },
  { id: 't4', title: 'Write the retrieval tests', done: false, priority: 'medium', owner: 'Hamza' },
  { id: 't5', title: 'Book the evaluation room', done: false, priority: 'low', owner: 'Sara' },
]

export const courses = [
  { id: 'c1', title: 'Intro to Machine Learning', teacher: 'Dr. Rahman', hours: 12, seats: 3, emoji: '🧠', hue: 265 },
  { id: 'c2', title: 'React Patterns', teacher: 'M. Iqbal', hours: 8, seats: 0, emoji: '⚛️', hue: 200 },
  { id: 'c3', title: 'Database Systems', teacher: 'Dr. Nasir', hours: 15, seats: 7, emoji: '🗄️', hue: 150 },
  { id: 'c4', title: 'Research Methods', teacher: 'Dr. Fatima', hours: 6, seats: 2, emoji: '📚', hue: 30 },
]

export const projects = [
  { id: 'pr1', title: 'Daedalus', summary: 'Agentic website generation for small open-weight models.', tags: ['React', 'Python', 'LLM'], year: 2026, emoji: '🏛️', hue: 245 },
  { id: 'pr2', title: 'Cartographer', summary: 'Offline-first field survey tool for Android.', tags: ['Kotlin', 'SQLite'], year: 2025, emoji: '🗺️', hue: 160 },
  { id: 'pr3', title: 'Lumen', summary: 'Accessible design-token pipeline for design systems.', tags: ['CSS', 'Tooling'], year: 2025, emoji: '💡', hue: 45 },
]

export const revenueSeries = [12, 18, 15, 24, 30, 28, 36, 42, 39, 48, 52, 61]

export const metrics = [
  { id: 'm1', label: 'Valid runs', value: '21/21', delta: 4.5, icon: 'check-circle' },
  { id: 'm2', label: 'Mean score', value: '0.8667', delta: 1.6, icon: 'chart' },
  { id: 'm3', label: 'Model calls', value: '22', delta: -12, icon: 'settings' },
  { id: 'm4', label: 'Wall minutes', value: '81', delta: -0.5, icon: 'clock' },
]
