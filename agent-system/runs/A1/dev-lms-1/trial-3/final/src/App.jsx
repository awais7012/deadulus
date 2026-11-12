import React, { useState } from 'react';
import coursesData from './data.js';

const App = () => {
  const [courses, setCourses] = useState(coursesData);
  const [enrolled, setEnrolled] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [teacherMode, setTeacherMode] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: '', teacher: '', hours: '', seats: '' });

  const handleEnroll = (id) => {
    const updatedCourses = courses.map(course =>
      course.id === id ? { ...course, seats: course.seats - 1 } : course
    );
    setCourses(updatedCourses);
    setEnrolled(enrolled + 1);
  };

  const handleUnenroll = (id) => {
    const updatedCourses = courses.map(course =>
      course.id === id ? { ...course, seats: course.seats + 1 } : course
    );
    setCourses(updatedCourses);
    setEnrolled(enrolled - 1);
  };

  const handleSearchChange = (event) => {
    setSearchTerm(event.target.value);
  };

  const handleTeacherModeChange = () => {
    setTeacherMode(!teacherMode);
  };

  const handleNewCourseChange = (event) => {
    setNewCourse({ ...newCourse, [event.target.name]: event.target.value });
  };

  const handleAddCourse = () => {
    if (newCourse.title && newCourse.teacher && newCourse.hours && newCourse.seats) {
      const newId = Math.max(...courses.map(course => course.id)) + 1;
      const newCourseObj = { id: newId, ...newCourse };
      setCourses([...courses, newCourseObj]);
      setNewCourse({ title: '', teacher: '', hours: '', seats: '' });
      setTeacherMode(false);
    }
  };

  const filteredCourses = courses
    .filter(course => course.title.toLowerCase().includes(searchTerm.toLowerCase()))
    .filter(course => course.seats > 0);

  const enrolledCourses = courses.filter(course => course.seats === 0);

  return (
    <div className="app">
      <header className="header">
        <h1>Course Portal</h1>
        <span>Enrolled: {enrolled}</span>
      </header>
      <main className="main">
        <section className="search">
          <input type="text" placeholder="Search courses" value={searchTerm} onChange={handleSearchChange} />
        </section>
        <section className="course-list">
          <h2>Courses</h2>
          <button onClick={handleTeacherModeChange}>
            {teacherMode ? 'Exit Teacher Mode' : 'Teacher Mode'}
          </button>
          {teacherMode && (
            <div className="new-course-form">
              <input type="text" name="title" placeholder="Title" value={newCourse.title} onChange={handleNewCourseChange} />
              <input type="text" name="teacher" placeholder="Teacher" value={newCourse.teacher} onChange={handleNewCourseChange} />
              <input type="number" name="hours" placeholder="Hours" value={newCourse.hours} onChange={handleNewCourseChange} />
              <input type="number" name="seats" placeholder="Seats" value={newCourse.seats} onChange={handleNewCourseChange} />
              <button onClick={handleAddCourse}>Add Course</button>
            </div>
          )}
          <div className="grid">
            {filteredCourses.map(course => (
              <div key={course.id} className="course-card">
                <h3>{course.title}</h3>
                <p>Teacher: {course.teacher}</p>
                <p>Hours: {course.hours}</p>
                <p>Seats Left: {course.seats}</p>
                {course.seats > 0 && (
                  <button onClick={() => handleEnroll(course.id)}>Enroll</button>
                )}
                {course.seats === 0 && <span>Full</span>}
              </div>
            ))}
          </div>
        </section>
        <section className="enrolled-courses">
          <h2>My Courses</h2>
          <div className="grid">
            {enrolledCourses.map(course => (
              <div key={course.id} className="course-card">
                <h3>{course.title}</h3>
                <p>Teacher: {course.teacher}</p>
                <p>Hours: {course.hours}</p>
                <button onClick={() => handleUnenroll(course.id)}>Unenroll</button>
              </div>
            ))}
          </div>
        </section>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Course Portal</p>
      </footer>
    </div>
  );
};

export default App;
