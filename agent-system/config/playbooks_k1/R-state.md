# R-state: lists, carts, selections (the same pattern for products, courses, tasks)
R-T1  RULE: Keep the selected or created things in one array in App and derive counts and totals from it.
      const [items, setItems] = useState([]);
      const add = (p) => setItems((l) => l.some((i) => i.id === p.id)
        ? l.map((i) => (i.id === p.id ? { ...i, qty: i.qty + 1 } : i))
        : [...l, { ...p, qty: 1 }]);
      const update = (id, qty) => setItems((l) => l.map((i) => (i.id === id ? { ...i, qty: Math.max(1, qty) } : i)));
      const remove = (id) => setItems((l) => l.filter((i) => i.id !== id));
      const count = items.reduce((n, i) => n + i.qty, 0);
      const total = items.reduce((s, i) => s + Number(i.price ?? 0) * i.qty, 0);
R-T2  RULE: Show the count as a visible badge in the header (Cart (3)) and update it on add AND remove.
      WHY: a badge that never moves looks broken even when the state is right.
R-T3  RULE: Every line in the list has a Remove button, a quantity control, and the total is shown with money().
R-T4  RULE: For any create/read/update/delete screen (tasks, courses, posts) use the same shape:
      add(item) appends with a new id, update(id, changes) replaces by id, remove(id) filters by id.
      Give every button a type="button" and a text label.
      CHECK: clicking add, then remove changes the visible count, and nothing crashes.
