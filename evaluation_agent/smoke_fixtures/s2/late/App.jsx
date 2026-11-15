import React from 'react'

// Landmarks that appear AFTER a timer, longer than the old fixed 600 ms delay. With the amended
// instrument (which waits for the landmark count to settle) this page must PASS S2; with the old
// instrument it would be measured at ~600 ms and count a single landmark.
export default function App() {
  const [ready, setReady] = React.useState(false)
  React.useEffect(() => {
    const t = setTimeout(() => setReady(true), 900)
    return () => clearTimeout(t)
  }, [])
  if (!ready) {
    return <main><p>Loading the page…</p></main>
  }
  return (
    <>
      <header><h1>Late landmarks</h1></header>
      <main><p>This page rendered its landmarks after a timer.</p></main>
      <footer><p>Footer content</p></footer>
    </>
  )
}
