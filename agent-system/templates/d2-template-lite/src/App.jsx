// Neutral placeholder page. Replace this file with the task's application.
//
// This page exists so the prepared project builds before anything is written, and so the harness can
// detect a run that returned the starter unchanged: a project whose src/App.jsx equals this file fails
// the template gate.
import { Container, Stack } from '@/components/ui/layout.jsx'
import { Card } from '@/components/ui/data.jsx'
import { Button } from '@/components/ui/actions.jsx'

export default function App() {
  return (
    <Container>
      <Stack gap={4}>
        <Card>
          <h1>Daedalus starter page</h1>
          <p>Replace src/App.jsx with the application the task asks for.</p>
          <Button variant="primary">Placeholder action</Button>
        </Card>
      </Stack>
    </Container>
  )
}
