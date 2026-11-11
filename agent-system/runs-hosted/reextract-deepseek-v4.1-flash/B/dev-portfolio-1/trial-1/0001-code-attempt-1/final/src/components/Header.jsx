export default function Header() {
  return (
    <header className="site-header">
      <div className="container">
        <a href="#top" className="logo">
          Sara<span>.</span>Malik
        </a>
        <nav className="nav" aria-label="Primary">
          <a href="#about">About</a>
          <a href="#work">Work</a>
          <a href="#services">Services</a>
          <a href="#contact">Contact</a>
        </nav>
      </div>
    </header>
  );
}
