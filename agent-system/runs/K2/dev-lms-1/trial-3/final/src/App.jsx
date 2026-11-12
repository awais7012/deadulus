import React, { useState } from 'react';
import coursesData from './data';

const App = () => {
  const [courses, setCourses] = useState(coursesData);
  const [search, setSearch] = useState('');
  const [enrolled, setEnrolled] = useState([]);
  const [teacherMode, setTeacherMode] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: '', teacher: '', hours: '', seats: '' });

  const enroll = (course) => {
    if (course.seats > 0) {
      setCourses(courses.map(c => c.id === course.id ? { ...c, seats: c.seats - 1 } : c));
      setEnrolled([...enrolled, course]);
    }
  };

  const unenroll = (course) => {
    setCourses(courses.map(c => c.id === course.id ? { ...c, seats: c.seats + 1 } : c));
    setEnrolled(enrolled.filter(c => c.id !== course.id));
  };

  const addCourse = () => {
    if (newCourse.title && newCourse.teacher && newCourse.hours && newCourse.seats) {
      setCourses([...courses, { id: Date.now(), ...newCourse }]);
      setNewCourse({ title: '', teacher: '', hours: '', seats: '' });
      setTeacherMode(false);
    }
  };

  const filteredCourses = courses.filter(course => course.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="app">
      <header>
        <h1>Course Portal</h1>
        <span>Enrolled: {enrolled.length}</span>
        <button onClick={() => setTeacherMode(!teacherMode)}>Teacher Mode</button>
      </header>
      <main>
        <section>
          <h2>Courses</h2>
          <input type="text" placeholder="Search courses" value={search} onChange={e => setSearch(e.target.value)} />
          <div className="course-grid">
            {filteredCourses.map(course => (
              <div key={course.id} className="course-card">
                <h3>{course.title}</h3>
                <p>Teacher: {course.teacher}</p>
                <p>Hours: {course.hours}</p>
                <p>Seats Left: {course.seats}</p>
                {course.seats > 0 ? (
                  <button onClick={() => enroll(course)}>Enroll</button>
                ) : (
                  <span>Full</span>
                )}
              </div>
            ))}
          </div>
        </section>
        {teacherMode && (
          <section>
            <h2>Add Course</h2>
            <input type="text" placeholder="Title" value={newCourse.title} onChange={e => setNewCourse({ ...newCourse, title: e.target.value })} />
            <input type="text" placeholder="Teacher" value={newCourse.teacher} onChange={e => setNewCourse({ ...newCourse, teacher: e.target.value })} />
            <input type="number" placeholder="Hours" value={newCourse.hours} onChange={e => setNewCourse({ ...newCourse, hours: e.target.value })} />
            <input type="number" placeholder="Seats" value={newCourse.seats} onChange={e => setNewCourse({ ...newCourse, seats: e.target.value })} />
            <button onClick={addCourse}>Add Course</button>
          </section>
        )}
        <section>
          <h2>My Courses</h2>
          {enrolled.length > 0 ? (
            <div className="course-grid">
              {enrolled.map(course => (
                <div key={course.id} className="course-card">
                  <h3>{course.title}</h3>
                  <p>Teacher: {course.teacher}</p>
                  <p>Hours: {course.hours}</p>
                  <button onClick={() => unenroll(course)}>Unenroll</button>
                </div>
              ))}
            </div>
          ) : (
            <p>No courses enrolled yet.</p>
          )}
        </section>
      </main>
    </div>
  );
};

export default App;
