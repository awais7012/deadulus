import { useState } from 'react'
import { Page, Header, Section, Card, Row, Input, Button, Tabs, InlineEdit, Empty, Badge, Footer, useCollection } from './kit.jsx'
import { courses } from './data'

export default function App() {
  const [search, setSearch] = useState('')
  const [teacherMode, setTeacherMode] = useState(false)
  const [newCourse, setNewCourse] = useState({ title: '', teacher: '', hours: '', seats: '' })

  const allCourses = useCollection(courses)
  const visibleCourses = allCourses.items.filter((c) => c.title.toLowerCase().includes(search.toLowerCase()))
  const enrolledCourses = allCourses.items.filter((c) => c.enrolled)

  const enroll = (id) => {
    if (allCourses.items.find((c) => c.id === id).seats > 0) {
      allCourses.update(id, { enrolled: true, seats: allCourses.items.find((c) => c.id === id).seats - 1 })
    }
  }

  const unenroll = (id) => {
    allCourses.update(id, { enrolled: false, seats: allCourses.items.find((c) => c.id === id).seats + 1 })
  }

  const addCourse = (e) => {
    e.preventDefault()
    if (newCourse.title && newCourse.teacher && newCourse.hours && newCourse.seats) {
      allCourses.add({ ...newCourse, id: Date.now(), enrolled: false })
      setNewCourse({ title: '', teacher: '', hours: '', seats: '' })
      setTeacherMode(false)
    }
  }

  return (
    <Page theme="forest-green">
      <Header brand="Course Portal" right={<Badge>Enrolled: {enrolledCourses.length}</Badge>} />
      <Section title="Courses" subtitle="Browse and enroll in courses.">
        <Row>
          <Input label="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Button variant="primary" onClick={() => setTeacherMode(!teacherMode)}>
            {teacherMode ? 'Cancel' : 'Teacher Mode'}
          </Button>
        </Row>
        {teacherMode && (
          <Card>
            <form onSubmit={addCourse}>
              <Input label="Title" value={newCourse.title} onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })} />
              <Input label="Teacher" value={newCourse.teacher} onChange={(e) => setNewCourse({ ...newCourse, teacher: e.target.value })} />
              <Input label="Hours" value={newCourse.hours} onChange={(e) => setNewCourse({ ...newCourse, hours: e.target.value })} />
              <Input label="Seats" value={newCourse.seats} onChange={(e) => setNewCourse({ ...newCourse, seats: e.target.value })} />
              <Button type="submit">Add Course</Button>
            </form>
          </Card>
        )}
        <Grid min={2}>
          {visibleCourses.map((c) => (
            <Card key={c.id}>
              <div className="row">
                <div>
                  <h3>{c.title}</h3>
                  <p>{c.teacher}</p>
                  <p>{c.hours} hours</p>
                  <p>{c.seats} seats left</p>
                </div>
                <div>
                  {c.enrolled ? (
                    <Button variant="danger" onClick={() => unenroll(c.id)}>Unenroll</Button>
                  ) : (
                    <Button onClick={() => enroll(c.id)}>Enroll</Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </Grid>
      </Section>
      <Section title="My Courses">
        {enrolledCourses.length === 0 ? (
          <Empty message="No courses enrolled." />
        ) : (
          <Grid min={2}>
            {enrolledCourses.map((c) => (
              <Card key={c.id}>
                <div className="row">
                  <div>
                    <h3>{c.title}</h3>
                    <p>{c.teacher}</p>
                    <p>{c.hours} hours</p>
                  </div>
                </div>
              </Card>
            ))}
          </Grid>
        )}
      </Section>
      <Footer>{enrolledCourses.length} of {allCourses.items.length} courses enrolled</Footer>
    </Page>
  )
}
