import React, { useState } from 'react';
import { courses } from './data';

const App = () => {
  const [enrolled, setEnrolled] = useState([]);
  const [search, setSearch] = useState('');
  const [teacherMode, setTeacherMode] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: '', teacher: '', hours: '', seats: '' });

  const handleEnroll = (course) => {
    if (course.seats > 0) {
      setEnrolled([...enrolled, course]);
      setCourses(courses.map(c => c.id === course.id ? { ...c, seats: c.seats - 1 } : c));
      setHeaderCount(enrolled.length + 1);
    }
  };

  const handleUnenroll = (course) => {
    setEnrolled(enrolled.filter(c => c.id !== course.id));
    setCourses(courses.map(c => c.id === course.id ? { ...c, seats: c.seats + 1 } : c));
    setHeaderCount(enrolled.length - 1);
  };

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
  };

  const handleTeacherModeChange = () => {
    setTeacherMode(!teacherMode);
  };

  const handleNewCourseChange = (e) => {
    setNewCourse({ ...newCourse, [e.target.name]: e.target.value });
  };

  const handleAddCourse = () => {
    if (newCourse.title && newCourse.teacher && newCourse.hours && newCourse.seats) {
      setCourses([...courses, { id: courses.length + 1, ...newCourse }]);
      setNewCourse({ title: '', teacher: '', hours: '', seats: '' });
      setTeacherMode(false);
    }
  };

  const filteredCourses = courses.filter(course => course.title.toLowerCase().includes(search.toLowerCase()));

  const headerCount = enrolled.length;

  return (
    <div className="App">
      <header>
        <h1>Course Portal</h1>
        <p>Enrolled: {headerCount}</p>
        <button onClick={handleTeacherModeChange}>{teacherMode ? 'Exit Teacher Mode' : 'Enter Teacher Mode'}</button>
      </header>
      <main>
        <section>
          <h2>Search Courses</h2>
          <input type="text" value={search} onChange={handleSearchChange} placeholder="Search by title" />
        </section>
        <section>
          <h2>Courses</h2>
          <div className="course-grid">
            {filteredCourses.map(course => (
              <div key={course.id} className="course-card">
                <h3>{course.title}</h3>
                <p>Teacher: {course.teacher}</p>
                <p>Hours: {course.hours}</p>
                <p>Seats Left: {course.seats}</p>
                {course.seats > 0 ? (
                  <button onClick={() => handleEnroll(course)}>Enroll</button>
                ) : (
                  <button disabled>Enroll</button>
                )}
              </div>
            ))}
          </div>
        </section>
        {teacherMode && (
          <section>
            <h2>Add New Course</h2>
            <form>
              <input type="text" name="title" value={newCourse.title} onChange={handleNewCourseChange} placeholder="Title" />
              <input type="text" name="teacher" value={newCourse.teacher} onChange={handleNewCourseChange} placeholder="Teacher" />
              <input type="number" name="hours" value={newCourse.hours} onChange={handleNewCourseChange} placeholder="Hours" />
              <input type="number" name="seats" value={newCourse.seats} onChange={handleNewCourseChange} placeholder="Seats" />
              <button type="button" onClick={handleAddCourse}>Add Course</button>
            </form>
          </section>
        )}
        <section>
          <h2>My Courses</h2>
          <div className="course-grid">
            {enrolled.map(course => (
              <div key={course.id} className="course-card">
                <h3>{course.title}</h3>
                <p>Teacher: {course.teacher}</p>
                <p>Hours: {course.hours}</p>
                <p>Seats Left: {course.seats}</p>
                <button onClick={() => handleUnenroll(course)}>Unenroll</button>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};

export default App;
