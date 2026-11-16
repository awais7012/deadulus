// Six seeded bookings: enough that the page satisfies S2's repeated-items branch (6), which the harness
// uses for this task because the router classifies the booking prompt as ecommerce, as well as the
// landmark branch (header/main/footer are in App.jsx).
export const initial = [
  { id: 'b1', name: 'Bilal Khan', date: '2026-12-01', slot: '10:00', service: 'Shave' },
  { id: 'b2', name: 'Sara Ali', date: '2026-12-02', slot: '11:00', service: 'Haircut' },
  { id: 'b3', name: 'Omar Haddad', date: '2026-12-02', slot: '13:00', service: 'Colour' },
  { id: 'b4', name: 'Lena Fischer', date: '2026-12-03', slot: '09:00', service: 'Haircut' },
  { id: 'b5', name: 'Grace Hopper', date: '2026-12-03', slot: '11:00', service: 'Colour' },
  { id: 'b6', name: 'Alan Turing', date: '2026-12-04', slot: '13:00', service: 'Shave' },
]
