<nav className="bg-background p-4 flex justify-between items-center">
  <div className="text-2xl font-bold">{site.name}</div>
  <button
    className="md:hidden"
    onClick={site.toggleMenu}
    aria-label="Toggle menu"
  >
    {site.menuOpen ? 'Close' : 'Menu'}
  </button>
  <div className="hidden md:flex space-x-4">
    {site.links.map(link => (
      <a
        key={link.href}
        href={link.href}
        className="text-foreground hover:text-primary"
      >
        {link.label}
      </a>
    ))}
  </div>
</nav>

{site.status === 'loading' && <Skeleton className="h-40" />}
{site.status === 'error' && (
  <Alert variant="destructive">
    <AlertTitle>Error</AlertTitle>
    <AlertDescription>{site.error}</AlertDescription>
    <Button onClick={site.reload} size="sm">
      Retry
    </Button>
  </Alert>
)}

{site.status === 'ready' && site.dishes.length === 0 && (
  <p className="text-center p-8">Our menu is being prepared.</p>
)}

{site.status === 'ready' && site.dishes.length > 0 && (
  <section id="menu" className="py-8">
    <SushiConveyorMenu
      items={site.dishes}
      onAdd={site.inspect}
      eyebrow="Freshly Prepared"
      heading="Explore Our Menu"
      caption="Taste the best sushi in town!"
      autoplay
    />
    {site.detail && (
      <ProductDetail
        item={site.detail}
        onDismiss={site.closeDetail}
        action={site.detailAction}
      />
    )}
  </section>
)}

<section id="story" className="py-8">
  <h2 className="text-2xl font-bold mb-4">Our Story</h2>
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
    <Card>
      <CardHeader>
        <CardTitle>Our Mission</CardTitle>
        <CardDescription>To serve the freshest sushi in town.</CardDescription>
      </CardHeader>
      <CardContent>
        We believe in quality and freshness. Every dish is made with the finest ingredients.
      </CardContent>
    </Card>
    <Card>
      <CardHeader>
        <CardTitle>Our Location</CardTitle>
        <CardDescription>123 Sushi Street, City, Country</CardDescription>
      </CardHeader>
      <CardContent>
        Come visit us and enjoy the best sushi in town.
      </CardContent>
    </Card>
  </div>
</section>

<footer id="visit" className="bg-background p-4 text-center">
  <div className="text-foreground">
    {site.name} | {site.links.map(link => (
      <Link key={link.href} to={link.href} className="text-foreground hover:text-primary">
        {link.label}
      </Link>
    ))}
  </div>
  <div className="text-sm text-muted-foreground">
    © {new Date().getFullYear()} {site.name}. All rights reserved.
  </div>
</footer>