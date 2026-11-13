import React, { useState } from 'react';
import { Page, Header, Section, Grid, Card, Button, Input, Tabs, Badge, CartButton } from './kit.jsx';
import { courses } from './data';

const useCourseList = () => {
  const [list, setList] = useState(courses);
  const [enrolled, setEnrolled] = useState([]);

  const enroll = (id) => {
    if (list[id].seats > 0) {
      setList(list.map((course, i) => i === id ? { ...course, seats: course.seats - 1 } : course));
      setEnrolled([...enrolled, id]);
    }
  };

  const unenroll = (id) => {
    setList(list.map((course, i) => i === id ? { ...course, seats: course.seats + 1 } : course));
    setEnrolled(enrolled.filter(eid => eid !== id));
  };

  const isEnrolled = (id) => enrolled.includes(id);

  return { list, enroll, unenroll, isEnrolled };
};

const useTeacherMode = () => {
  const [mode, setMode] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: '', teacher: '', hours: '', seats: '' });

  const toggleMode = () => setMode(!mode);

  const addCourse = () => {
    if (newCourse.title && newCourse.teacher && newCourse.hours && newCourse.seats) {
      const newId = Math.max(...courses.map(c => c.id)) + 1;
      setList([...courses, { ...newCourse, id: newId, seats: parseInt(newCourse.seats) }]);
      setNewCourse({ title: '', teacher: '', hours: '', seats: '' });
      toggleMode();
    }
  };

  return { mode, newCourse, setNewCourse, toggleMode, addCourse };
};

const useFilter = (items, query, fields) => {
  const [filtered, setFiltered] = useState(items);

  React.useEffect(() => {
    const filteredItems = items.filter(item => 
      fields.some(field => item[field].toLowerCase().includes(query.toLowerCase()))
    );
    setFiltered(filteredItems);
  }, [items, query, fields]);

  return filtered;
};

const CourseCard = ({ course, enroll, unenroll, isEnrolled }) => (
  <Card hover flush>
    <h3>{course.title}</h3>
    <p>Teacher: {course.teacher}</p>
    <p>Hours: {course.hours}</p>
    <p>Seats Left: {course.seats}</p>
    {isEnrolled(course.id) ? (
      <Button variant="danger" onClick={() => unenroll(course.id)}>Unenroll</Button>
    ) : (
      <Button onClick={() => enroll(course.id)}>Enroll</Button>
    )}
  </Card>
);

const App = () => {
  const { list, enroll, unenroll, isEnrolled } = useCourseList();
  const { mode, newCourse, setNewCourse, toggleMode, addCourse } = useTeacherMode();
  const [query, setQuery] = useState('');
  const filteredCourses = useFilter(list, query, ['title']);

  return (
    <Page theme="sunset-coral">
      <Header brand="Daedalus Kit" right={<CartButton count={enrolled.length} />} />
      <Hero title="Course Portal" subtitle="Enroll in our courses" actions={<Button onClick={toggleMode}>Teacher Mode</Button>} />
      <Section title="Courses">
        <Input label="Search" value={query} onChange={setQuery} />
        <Grid min={2}>
          {filteredCourses.map(course => (
            <CourseCard key={course.id} course={course} enroll={enroll} unenroll={unenroll} isEnrolled={isEnrolled} />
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
      <Section title="My Courses">
        <Grid min={2}>
          {enrolled.map(id => (
            <CourseCard key={id} course={list[id]} enroll={() => {}} unenroll={() => {}} isEnrolled={() => true} />
          ))}
        </Grid>
      </Section>
    </Page>
  );
};

export default App;
