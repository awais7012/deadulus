<header className="bg-background text-foreground p-4">
  <div className="container flex justify-between items-center">
    <span className="text-primary-foreground font-bold">{site.name}</span>
    <button onClick={site.toggleMenu} className="md:hidden">
      {site.menuOpen ? 'Close' : 'Menu'}
    </button>
    {site.menuOpen && (
      <div className="md:hidden flex gap-4">
        {site.links.map(link => (
          <Link key={link.href} to={link.href} className="text-primary-foreground">
            {link.label}
          </Link>
        ))}
      </div>
    )}
  </div>
</header>
<section className="bg-primary text-primary-foreground text-center py-16">
  <div className="container">
    <h1 className="text-5xl font-bold mb-4">Welcome to {site.name}</h1>
    <p className="text-lg mb-8">Experience the best cuisine in town.</p>
    {ctaElement}
  </div>
</section>
<section className="bg-background text-foreground py-16">
  <div className="container">
    <h2 className="text-3xl font-bold mb-8">Our Menu</h2>
    {menuElement}
  </div>
</section>
<section className="bg-card text-card-foreground py-16">
  <div className="container">
    <h2 className="text-3xl font-bold mb-8">Our Story</h2>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      <Card>
        <CardHeader>
          <CardTitle>Our Mission</CardTitle>
        </CardHeader>
        <CardContent>
          <p>We strive to provide the freshest and most delicious food in town.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Our History</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Opened in 2010, we've been serving the community with love and care.</p>
        </CardContent>
      </Card>
    </div>
  </div>
</section>
<footer className="bg-background text-foreground py-4">
  <div className="container flex justify-between items-center">
    <span className="text-primary-foreground">{site.name}</span>
    <ul className="flex gap-4">
      {site.links.map(link => (
        <li key={link.href}>
          <Link to={link.href} className="text-primary-foreground">
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  </div>
</footer>