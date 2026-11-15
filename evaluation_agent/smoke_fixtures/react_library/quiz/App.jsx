import React from 'react'
import { questions } from './data.js'
import { Container, Section, Stack } from '@/components/ui/layout.jsx'
import { Button } from '@/components/ui/actions.jsx'

export default function App() {
  const [index, setIndex] = React.useState(0)
  const [score, setScore] = React.useState(0)
  const [picked, setPicked] = React.useState(null)

  if (index >= questions.length) {
    return (
      <Container>
        <header><h1>Quick quiz</h1></header>
        <main>
          <Section title="Result">
            <p>Final score: {score} of {questions.length}</p>
            <Button variant="primary" onClick={() => { setIndex(0); setScore(0); setPicked(null) }}>Restart</Button>
          </Section>
        </main>
        <footer><p>Quick quiz</p></footer>
      </Container>
    )
  }

  const q = questions[index]

  function answer(i) {
    if (picked !== null) return
    setPicked(i)
    if (i === q.correct) setScore((s) => s + 1)
  }

  return (
    <Container>
      <header>
        <h1>Quick quiz</h1>
        <span>Question {index + 1} of {questions.length}</span>
        <span>Score: {score}</span>
      </header>
      <main>
        <Section title={q.text}>
          <Stack gap={3}>
            {q.options.map((opt, i) => (
              <Button key={i} variant="outline" disabled={picked !== null} onClick={() => answer(i)}>
                {String.fromCharCode(65 + i)}) {opt}
              </Button>
            ))}
            {picked !== null ? <p>{picked === q.correct ? 'Correct' : 'Wrong'}</p> : null}
            {picked !== null ? (
              <Button variant="primary" onClick={() => { setIndex((i) => i + 1); setPicked(null) }}>Next</Button>
            ) : null}
          </Stack>
        </Section>
      </main>
      <footer><p>Quick quiz</p></footer>
    </Container>
  )
}
