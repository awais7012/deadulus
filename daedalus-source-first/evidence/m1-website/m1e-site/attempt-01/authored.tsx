<header className="bg-background text-foreground p-4">
  <div className="container flex justify-between items-center">
    <h1 className="text-primary-foreground text-2xl font-bold">{site.name}</h1>
    <button onClick={site.toggleMenu} className="md:hidden">
      {site.menuOpen ? 'Close Menu' : 'Open Menu'}
    </button>
    {site.menuOpen && (
      <div className="md:hidden flex gap-4">
        {site.links.map(link => (
          <Link key={link.href} to={link.href} className="text-primary-foreground hover:text-primary">
            {link.label}
          </Link>
        ))}
      </div>
    )}
  </div>
</header>
<section className="bg-primary text-primary-foreground text-center py-16">
  <div className="container">
    <h1 className="text-6xl font-bold mb-4">Welcome to {site.name}</h1>
    <p className="text-xl mb-8">Experience the best cuisine in town.</p>
    {ctaElement}
  </div>
</section>
<section className="bg-background text-foreground py-16">
  <div className="container">
    <h2 className="text-4xl font-bold mb-8">Our Menu</h2>
    {menuElement}
  </div>
</section>
<section className="bg-background text-foreground py-16">
  <div className="container">
    <h2 className="text-4xl font-bold mb-8">Our Story</h2>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
      <Card>
        <CardHeader>
          <CardTitle>Our Mission</CardTitle>
        </CardHeader>
        <CardContent>
          <p>To serve the freshest, most delicious food in a welcoming atmosphere.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Our History</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Opened in 2010, we've been serving our community with love and care.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Our Team</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Our chefs and staff are passionate about what they do and make every meal a special experience.</p>
        </CardContent>
      </Card>
    </div>
  </div>
</section>
<footer className="bg-background text-foreground py-4">
  <div className="container flex justify-between items-center">
    <p className="text-muted-foreground">© {new Date().getFullYear()} {site.name}</p>
    <ul className="flex gap-4">
      {site.links.map(link => (
        <li key={link.href}>
          <Link to={link.href} className="text-muted-foreground hover:text-primary">
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  </div>
</footer>