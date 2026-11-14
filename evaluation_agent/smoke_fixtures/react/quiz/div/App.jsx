import React from 'react'
import { questions } from './data.js'

export default function App() {
  const [index, setIndex] = React.useState(0)
  const [score, setScore] = React.useState(0)
  const [picked, setPicked] = React.useState(null)

  if (index >= questions.length) {
    return (
      <div>
        <div className="bar"><div className="brand">Quick quiz</div></div>
        <div className="body">
          <div className="panel">
            <h2>Result</h2>
            <div>Final score: {score} of {questions.length}</div>
            <div role="button" tabIndex={0} className="btn" onClick={() => { setIndex(0); setScore(0); setPicked(null) }}
                 onKeyDown={(e) => e.key === 'Enter' && (setIndex(0), setScore(0), setPicked(null))}>Restart</div>
          </div>
        </div>
      </div>
    )
  }

  const q = questions[index]
  const answer = (i) => {
    if (picked !== null) return
    setPicked(i)
    if (i === q.correct) setScore((s) => s + 1)
  }

  return (
    <div>
      <div className="bar">
        <div className="brand">Quick quiz</div>
        <div>Question {index + 1} of {questions.length}</div>
        <div>Score: {score}</div>
      </div>
      <div className="body">
        <div className="panel">
          <h2>{q.text}</h2>
          <div className="answers">
            {q.options.map((opt, i) => (
              <div key={i} role="button" tabIndex={0} className={picked === null ? 'btn' : 'btn off'}
                   aria-disabled={picked !== null}
                   onClick={() => answer(i)} onKeyDown={(e) => e.key === 'Enter' && answer(i)}>
                {String.fromCharCode(65 + i)}) {opt}
              </div>
            ))}
          </div>
          {picked !== null ? <div>{picked === q.correct ? 'Correct' : 'Wrong'}</div> : null}
          {picked !== null ? (
            <div role="button" tabIndex={0} className="btn" onClick={() => { setIndex((i) => i + 1); setPicked(null) }}
                 onKeyDown={(e) => e.key === 'Enter' && (setIndex((i) => i + 1), setPicked(null))}>Next</div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
