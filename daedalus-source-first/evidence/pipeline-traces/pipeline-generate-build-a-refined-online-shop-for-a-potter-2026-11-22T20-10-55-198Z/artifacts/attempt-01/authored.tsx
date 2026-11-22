<div className="container-shell">
  <nav className="hidden md:flex justify-between items-center py-4">
    {shop.links.map((link, index) => (
      <a key={index} href={link.href} className="text-foreground hover:text-muted-foreground">
        {link.label}
      </a>
    ))}
  </nav>
  <nav className="md:hidden flex justify-between items-center py-4">
    {shop.links.map((link, index) => (
      <a key={index} href={link.href} className="text-foreground hover:text-muted-foreground">
        {link.label}
      </a>
    ))}
  </nav>
</div>
<div className="container-shell">
  <section className="bg-background py-16 text-center">
    <h1 className="text-3xl font-bold text-foreground">{shop.name}</h1>
    {ctaElement}
  </section>
</div>
<div className="container-shell">
  <section className="bg-card py-16">
    <h2 className="text-2xl font-bold text-foreground mb-4">Explore Our Collection</h2>
    <p className="text-muted-foreground">Discover our carefully crafted pottery pieces.</p>
  </section>
</div>
<div className="container-shell">
  <section id="story" className="bg-background py-16">
    <h2 className="text-2xl font-bold text-foreground mb-4">About Us</h2>
    <p className="text-sm text-muted-foreground">Welcome to our pottery studio. We create unique, handcrafted pieces that bring joy and beauty to your home.</p>
  </section>
</div>
<div className="container-shell">
  <footer className="bg-background py-4 text-center">
    <p className="text-muted-foreground">© {new Date().getFullYear()} {shop.name}. All rights reserved.</p>
  </footer>
</div>