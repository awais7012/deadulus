<div className="container-shell">
  <nav className="hidden md:flex justify-between items-center py-4">
    {shop.links.map((link, index) => (
      <a key={index} href={link.href} className="text-muted-foreground hover:text-foreground">
        {link.label}
      </a>
    ))}
  </nav>
  <nav className="md:hidden flex justify-between items-center py-4">
    <a href="/" className="text-muted-foreground hover:text-foreground">
      Home
    </a>
    <a href="/catalogue" className="text-muted-foreground hover:text-foreground">
      Catalogue
    </a>
  </nav>
</div>
<div className="container-shell">
  <section className="bg-background text-foreground py-16">
    <h1 className="text-3xl font-bold text-center">{shop.name}</h1>
    {ctaElement}
  </section>
</div>
<div className="container-shell">
  <section className="bg-card text-foreground py-16">
    <h2 className="text-2xl font-bold mb-4">Explore Our Collection</h2>
  </section>
</div>
<div className="container-shell">
  <section id="story" className="bg-background text-foreground py-16">
    <h2 className="text-2xl font-bold mb-4">About Us</h2>
    <p className="text-sm">Welcome to our pottery studio. We handcraft beautiful pieces with love and care.</p>
  </section>
</div>
<div className="container-shell">
  <footer className="bg-background text-foreground py-4 text-center">
    <p className="text-sm">© {new Date().getFullYear()} {shop.name}. All rights reserved.</p>
  </footer>
</div>