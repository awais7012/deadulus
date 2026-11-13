import React, { useState } from 'react';
import { Page, Header, Section, Grid, Card, Button, Input, Tabs, Notice } from './kit.jsx';
import { courses } from './data.js';

const useCourseList = () => {
  const [items, setItems] = useState(courses);
  const [enrolled, setEnrolled] = useState([]);

  const enroll = (id) => {
    if (items[id].seats > 0) {
      setItems(items.map((course, i) => i === id ? { ...course, seats: course.seats - 1 } : course));
      setEnrolled([...enrolled, id]);
    }
  };

  const unenroll = (id) => {
    setItems(items.map((course, i) => i === id ? { ...course, seats: course.seats + 1 } : course));
    setEnrolled(enrolled.filter(eid => eid !== id));
  };

  return { items, enrolled, enroll, unenroll };
};

const useTeacherMode = () => {
  const [mode, setMode] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: '', teacher: '', hours: '', seats: '' });

  const toggleMode = () => setMode(!mode);

  const addCourse = () => {
    if (newCourse.title && newCourse.teacher && newCourse.hours && newCourse.seats) {
      const id = Math.max(...courses.map(c => c.id)) + 1;
      setItems([...courses, { ...newCourse, id, seats: parseInt(newCourse.seats) }]);
      setNewCourse({ title: '', teacher: '', hours: '', seats: '' });
      toggleMode();
    }
  };

  return { mode, newCourse, setNewCourse, toggleMode, addCourse };
};

const CourseCard = ({ course, enrolled, onEnroll, onUnenroll }) => (
  <Card hover flush>
    <h3>{course.title}</h3>
    <p>Teacher: {course.teacher}</p>
    <p>Hours: {course.hours}</p>
    <p>Seats Left: {course.seats}</p>
    {enrolled.includes(course.id) ? (
      <Button variant="danger" onClick={() => onUnenroll(course.id)}>Unenroll</Button>
    ) : (
      <Button onClick={() => onEnroll(course.id)}>Enroll</Button>
    )}
  </Card>
);

const App = () => {
  const { items, enrolled, enroll, unenroll } = useCourseList();
  const { mode, newCourse, setNewCourse, toggleMode, addCourse } = useTeacherMode();
  const [query, setQuery] = useState('');

  const filteredItems = useFilter(items, query, ['title']);

  return (
    <Page theme="forest-green">
      <Header brand="Daedalus Kit" links={[{ label: 'Enrolled: ' + enrolled.length }]} right={<Button onClick={toggleMode}>Teacher Mode</Button>} />
      <Section id="courses" title="Courses">
        <Input label="Search" value={query} onChange={setQuery} />
        <Grid min={2}>
          {filteredItems.map(course => (
            <CourseCard key={course.id} course={course} enrolled={enrolled} onEnroll={enroll} onUnenroll={unenroll} />
          ))}
        </Grid>
      </Section>
      {mode && (
        <Modal open={mode} title="Add Course" onClose={toggleMode}>
          <Input label="Title" value={newCourse.title} onChange={e => setNewCourse({ ...newCourse, title: e.target.value })} />
          <Input label="Teacher" value={newCourse.teacher} onChange={e => setNewCourse({ ...newCourse, teacher: e.target.value })} />
          <Input label="Hours" value={newCourse.hours} onChange={e => setNewCourse({ ...newCourse, hours: e.target.value })} />
          <Input label="Seats" value={newCourse.seats} onChange={e => setNewCourse({ ...newCourse, seats: e.target.value })} />
          <Button onClick={addCourse}>Add Course</Button>
        </Modal>
      )}
      <Section id="my-courses" title="My Courses">
        <Grid min={2}>
          {enrolled.map(id => (
            <CourseCard key={id} course={items.find(c => c.id === id)} enrolled={enrolled} onEnroll={enroll} onUnenroll={unenroll} />
          ))}
        </Grid>
      </Section>
    </Page>
  );
};

export default App;
