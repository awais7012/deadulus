<div className="container-shell">
  <div className="flex justify-between items-center py-4">
    <div className="text-foreground">
      {site.name}
    </div>
    <div className="hidden md:flex items-center gap-6">
      {site.links.map(l => (
        <Link key={l.href} to={l.href} className="text-muted-foreground hover:text-foreground">
          {l.label}
        </Link>
      ))}
    </div>
    <button className="md:hidden text-muted-foreground hover:text-foreground" onClick={site.toggleMenu}>
      Menu
    </button>
  </div>
  {site.menuOpen && (
    <div className="md:hidden bg-background p-4">
      {site.links.map(l => (
        <Link key={l.href} to={l.href} className="block text-muted-foreground hover:text-foreground py-2">
          {l.label}
        </Link>
      ))}
    </div>
  )}
</div>
<div className="container-shell relative bg-primary text-primary-foreground py-16">
  <img className="absolute inset-0 h-full w-full object-cover" src="/media/hero-dining.svg" alt=""/>
  <div className="absolute inset-0 bg-primary/70"/>
  <div className="relative z-10 text-center">
    <h1 className="text-4xl font-bold">Welcome to {site.name}</h1>
    <p className="text-lg text-muted-foreground">Experience the best dining in town.</p>
    {ctaElement}
  </div>
</div>
<div className="container-shell py-16">
  <h2 className="text-2xl font-bold mb-8">Our Menu</h2>
  {menuElement}
</div>
<div className="container-shell py-16">
  <h2 className="text-2xl font-bold mb-8">Our Story</h2>
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
    {site.links.map(l => (
      <Card key={l.href} className="bg-background shadow-md">
        <CardHeader className="bg-card">
          <CardTitle>{l.label}</CardTitle>
        </CardHeader>
        <CardContent>
          <CardDescription>{l.label} is a key part of our story.</CardDescription>
        </CardContent>
      </Card>
    ))}
  </div>
</div>
<footer className="container-shell bg-background py-8 text-center">
  <div className="text-muted-foreground">
    © {new Date().getFullYear()} {site.name}. All rights reserved.
  </div>
</footer>