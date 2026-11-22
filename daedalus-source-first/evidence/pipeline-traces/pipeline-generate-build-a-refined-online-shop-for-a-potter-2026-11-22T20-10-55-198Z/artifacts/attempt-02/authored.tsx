<div className="container-shell">
  <nav className="flex justify-between items-center py-4">
    <div className="hidden md:flex">
      {shop.links.map((link, index) => (
        <a key={index} href={link.href} className="text-foreground hover:text-muted-foreground px-4">
          {link.label}
        </a>
      ))}
    </div>
    <div className="md:hidden">
      <button className="text-foreground hover:text-muted-foreground px-4">Menu</button>
    </div>
  </nav>
</div>
<div className="container-shell">
  <section className="bg-background py-16 text-center">
    <h1 className="text-3xl text-foreground">Welcome to {shop.name}</h1>
    {ctaElement}
  </section>
</div>
<div className="container-shell">
  <div className="py-16">
    <h2 className="text-3xl text-foreground">Explore Our Collection</h2>
  </div>
</div>
<div className="container-shell">
  <div id="story" className="py-16">
    <p className="text-sm text-muted-foreground">Discover the beauty of our handmade pottery pieces. Each piece is a work of art, crafted with love and care.</p>
  </div>
</div>
<div className="container-shell">
  <footer className="bg-background py-16 text-center">
    <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} {shop.name}. All rights reserved.</p>
  </footer>
</div>