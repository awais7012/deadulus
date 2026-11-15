import React from 'react'

// Three landmarks exist in the DOM, but the footer has a 0x0 box, so only two are rendered.
// S2 counts rendered landmarks, so this must FAIL - and the body-children fallback must not rescue it.
export default function App() {
  return (
    <>
      <header><h1>Zero-box landmark</h1></header>
      <main><p>The footer of this page is present in the DOM but has a zero-sized box.</p></main>
      <footer style={{ width: 0, height: 0, overflow: 'hidden' }}><p>Hidden footer</p></footer>
    </>
  )
}
