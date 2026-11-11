export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <p>
          © {new Date().getFullYear()} Sara Malik Photography ·{" "}
          <a href="mailto:hello@saramalik.photo">hello@saramalik.photo</a>
        </p>
      </div>
    </footer>
  );
}
