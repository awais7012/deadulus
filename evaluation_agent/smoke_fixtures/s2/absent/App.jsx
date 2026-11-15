import React from 'react'

// Only one landmark. S2 must FAIL (one landmark is not a page structure), not NOT_FOUND.
export default function App() {
  return (
    <main>
      <h1>No page landmarks</h1>
      <p>This app deliberately renders a single main element and nothing else.</p>
    </main>
  )
}
