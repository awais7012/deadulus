import React from 'react'
import { questions } from './data.js'

export default function App() {
  const [index, setIndex] = React.useState(0)
  const [score, setScore] = React.useState(0)
  const [picked, setPicked] = React.useState(null)

  if (index >= questions.length) {
    return (
      <>
        <header><h1>Quick quiz</h1></header>
        <main>
          <section>
            <h2>Result</h2>
            <p>Final score: {score} of {questions.length}</p>
            <button type="button" onClick={() => { setIndex(0); setScore(0); setPicked(null) }}>Restart</button>
          </section>
        </main>
      </>
    )
  }

  const q = questions[index]
  function answer(i) {
    if (picked !== null) return                      // one answer per question
    setPicked(i)
    if (i === q.correct) setScore((s) => s + 1)
  }

  return (
    <>
      <header>
        <h1>Quick quiz</h1>
        <span>Question {index + 1} of {questions.length}</span>
        <span>Score: {score}</span>
      </header>
      <main>
        <section>
          <h2>{q.text}</h2>
          <div role="group" aria-label="Answers">
            {q.options.map((opt, i) => (
              <button key={i} type="button" disabled={picked !== null} onClick={() => answer(i)}>
                {String.fromCharCode(65 + i)}) {opt}
              </button>
            ))}
          </div>
          {picked !== null ? <p>{picked === q.correct ? 'Correct' : 'Wrong'}</p> : null}
          {picked !== null ? (
            <button type="button" onClick={() => { setIndex((i) => i + 1); setPicked(null) }}>Next</button>
          ) : null}
        </section>
      </main>
    </>
  )
}
