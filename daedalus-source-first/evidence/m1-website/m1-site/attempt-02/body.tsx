<nav className="bg-background p-4 flex justify-between items-center">
  <Link to="/" className="text-2xl font-bold">{site.name}</Link>
  <div className="hidden md:flex space-x-4">
    {site.links.map(link => (
      <a key={link.href} href={link.href} className="text-foreground hover:text-primary">{link.label}</a>
    ))}
  </div>
  <button className="md:hidden" onClick={() => setShowMobileMenu(!showMobileMenu)}>
    {showMobileMenu ? 'Close' : 'Menu'}
  </button>
  {showMobileMenu && (
    <div className="md:hidden absolute top-16 left-0 bg-background p-4 w-full">
      {site.links.map(link => (
        <a key={link.href} href={link.href} className="block text-foreground hover:text-primary mb-2">{link.label}</a>
      ))}
    </div>
  )}
</nav>

<section className="bg-background py-16 text-center">
  <h1 className="text-4xl font-bold mb-4">Welcome to {site.name}</h1>
  <p className="text-lg mb-8">Experience the best cuisine in town.</p>
  <MagneticButton onClick={site.goToMenu}>Explore the menu</MagneticButton>
</section>

<section id="menu" className="bg-background py-16">
  {site.status === "loading" && <Skeleton className="h-40" />}
  {site.status === "error" && (
    <Alert variant="destructive">
      <AlertTitle>Error</AlertTitle>
      <AlertDescription>{site.error}</AlertDescription>
      <Button onClick={site.reload}>Retry</Button>
    </Alert>
  )}
  {site.status === "ready" && site.dishes.length === 0 && (
    <p className="text-center">Our menu is being prepared.</p>
  )}
  {site.status === "ready" && site.dishes.length > 0 && (
    <SushiConveyorMenu
      items={site.dishes}
      onAdd={(dish) => site.inspect(dish)}
      eyebrow="Fresh and delicious"
      heading="Our Menu"
      caption="Explore our carefully curated dishes."
      autoplay
    />
  )}
  {site.detail && (
    <ProductDetail
      item={site.detail}
      onDismiss={site.closeDetail}
      action={site.detailAction}
    />
  )}
</section>

<section id="story" className="bg-background py-16">
  <h2 className="text-3xl font-bold mb-4">Our Story</h2>
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
    <Card>
      <CardHeader>
        <CardTitle>Our Mission</CardTitle>
      </CardHeader>
      <CardContent>
        <p>To provide the best dining experience in town.</p>
      </CardContent>
    </Card>
    <Card>
      <CardHeader>
        <CardTitle>Our Values</CardTitle>
      </CardHeader>
      <CardContent>
        <ul>
          <li>Quality</li>
          <li>Service</li>
          <li>Community</li>
        </ul>
      </CardContent>
    </Card>
  </div>
</section>

<footer id="visit" className="bg-background py-4 text-center">
  <p>{site.name}</p>
  <div className="flex justify-center space-x-4">
    {site.links.map(link => (
      <a key={link.href} href={link.href} className="text-foreground hover:text-primary">{link.label}</a>
    ))}
  </div>
  <p className="text-sm">© {new Date().getFullYear()} {site.name}. All rights reserved.</p>
</footer>