# R-state: carts, selections, lists (same pattern for products, courses, tasks)
R-T1  Keep the things in one array in App and derive counts and totals from it. Example with a size choice
      (for no choice, drop size and use key = p.id):
      const [size, setSize] = useState('M');
      const [cart, setCart] = useState([]);
      const add = (p) => setCart((c) => {
        const key = p.id + '-' + size;
        return c.some((i) => i.key === key)
          ? c.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i))
          : [...c, { ...p, key, size, qty: 1 }];
      });
      const remove = (key) => setCart((c) => c.filter((i) => i.key !== key));
      const count = cart.reduce((n, i) => n + i.qty, 0);
      const total = cart.reduce((s, i) => s + Number(i.price ?? 0) * i.qty, 0);
R-T2  Show the count as a visible badge in the header, for example Cart (3). It changes on add AND on remove.
      Every line shows a Remove button and a quantity control. Show the total with money().
R-T3  Create / edit / delete screens use the same shape:
      const [items, setItems] = useState([]);
      const [text, setText] = useState('');
      const addItem = () => { if (!text.trim()) return; setItems((l) => [...l, { id: Date.now(), text: text.trim(), done: false }]); setText(''); };
      const toggle = (id) => setItems((l) => l.map((i) => (i.id === id ? { ...i, done: !i.done } : i)));
      const rename = (id, t) => setItems((l) => l.map((i) => (i.id === id ? { ...i, text: t } : i)));
      const removeItem = (id) => setItems((l) => l.filter((i) => i.id !== id));
      Buttons have type="button" and a text label. Show a counter such as "3 left" derived from items.
