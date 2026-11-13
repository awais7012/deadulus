import React, { useState } from 'react';
import { Page, Header, Section, Card, Row, Input, Button, Tabs, InlineEdit, Empty, Badge, Footer, useCollection } from './kit.jsx';
import { courses } from './data';

export default function App() {
  const [search, setSearch] = useState('');
  const [teacherMode, setTeacherMode] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: '', teacher: '', hours: '', seats: '' });
  const [enrolled, setEnrolled] = useState([]);

  const filteredCourses = courses.filter(course => course.title.toLowerCase().includes(search.toLowerCase()));

  const enroll = (course) => {
    if (course.seats > 0) {
      setEnrolled([...enrolled, course]);
      setCourses(courses.map(c => c.id === course.id ? { ...c, seats: c.seats - 1 } : c));
    }
  };

  const unenroll = (course) => {
    setEnrolled(enrolled.filter(c => c.id !== course.id));
    setCourses(courses.map(c => c.id === course.id ? { ...c, seats: c.seats + 1 } : c));
  };

  const addCourse = () => {
    if (newCourse.title && newCourse.teacher && newCourse.hours && newCourse.seats) {
      setCourses([...courses, { ...newCourse, id: courses.length + 1 }]);
      setNewCourse({ title: '', teacher: '', hours: '', seats: '' });
      setTeacherMode(false);
    }
  };

  return (
    <Page theme="forest-green">
      <Header brand="Course Portal" right={<Badge>Enrolled: {enrolled.length}</Badge>} />
      <Section title="Courses" subtitle="Search and enroll in courses.">
        <Row>
          <Input label="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Button variant="primary" onClick={() => setTeacherMode(!teacherMode)}>
            {teacherMode ? 'Cancel' : 'Add Course'}
          </Button>
        </Row>
        {teacherMode && (
          <Row>
            <Input label="Title" value={newCourse.title} onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })} />
            <Input label="Teacher" value={newCourse.teacher} onChange={(e) => setNewCourse({ ...newCourse, teacher: e.target.value })} />
            <Input label="Hours" value={newCourse.hours} onChange={(e) => setNewCourse({ ...newCourse, hours: e.target.value })} />
            <Input label="Seats" value={newCourse.seats} onChange={(e) => setNewCourse({ ...newCourse, seats: e.target.value })} />
            <Button variant="primary" onClick={addCourse}>Add</Button>
          </Row>
        )}
        <Row>
          {filteredCourses.map(course => (
            <Card key={course.id}>
              <div className="row">
                <div>
                  <h3>{course.title}</h3>
                  <p>{course.teacher}</p>
                  <p>{course.hours} hours</p>
                  <p>{course.seats} seats left</p>
                </div>
                <div>
                  {course.seats > 0 && (
                    <Button variant="primary" onClick={() => enroll(course)}>Enroll</Button>
                  )}
                  {enrolled.some(e => e.id === course.id) && (
                    <Button variant="danger" onClick={() => unenroll(course)}>Unenroll</Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </Row>
      </Section>
      <Section title="My Courses" subtitle="Courses you are enrolled in.">
        <Row>
          {enrolled.map(course => (
            <Card key={course.id}>
              <div className="row">
                <div>
                  <h3>{course.title}</h3>
                  <p>{course.teacher}</p>
                  <p>{course.hours} hours</p>
                </div>
              </div>
            </Card>
          ))}
        </Row>
      </Section>
      <Footer>{enrolled.length} of {courses.length} courses enrolled</Footer>
    </Page>
  );
}
