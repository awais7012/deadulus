import React, { useState } from 'react';
import coursesData from './data';

const App = () => {
  const [courses, setCourses] = useState(coursesData);
  const [enrolled, setEnrolled] = useState([]);
  const [search, setSearch] = useState('');
  const [teacherMode, setTeacherMode] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: '', teacher: '', hours: '', seats: '' });

  const handleEnroll = (courseId) => {
    const course = courses.find(c => c.id === courseId);
    if (course && course.seats > 0) {
      setCourses(courses.map(c => c.id === courseId ? { ...c, seats: c.seats - 1 } : c));
      setEnrolled([...enrolled, courseId]);
    }
  };

  const handleUnenroll = (courseId) => {
    const course = courses.find(c => c.id === courseId);
    if (course) {
      setCourses(courses.map(c => c.id === courseId ? { ...c, seats: c.seats + 1 } : c));
      setEnrolled(enrolled.filter(id => id !== courseId));
    }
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
      const newId = Math.max(...courses.map(c => c.id)) + 1;
      setCourses([...courses, { id: newId, ...newCourse }]);
      setNewCourse({ title: '', teacher: '', hours: '', seats: '' });
      setTeacherMode(false);
    }
  };

  const filteredCourses = courses.filter(c => c.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="app">
      <header className="header">
        <h1>Course Portal</h1>
        <span>Enrolled: {enrolled.length}</span>
      </header>
      <main className="main">
        <div className="search">
          <input type="text" placeholder="Search courses" value={search} onChange={handleSearchChange} />
        </div>
        <div className="course-list">
          {filteredCourses.map(course => (
            <div key={course.id} className="course-card">
              <h2>{course.title}</h2>
              <p>Teacher: {course.teacher}</p>
              <p>Hours: {course.hours}</p>
              <p>Seats Left: {course.seats}</p>
              {course.seats > 0 ? (
                <button onClick={() => handleEnroll(course.id)}>Enroll</button>
              ) : (
                <button disabled>Enroll</button>
              )}
            </div>
          ))}
        </div>
        <div className="my-courses">
          <h2>My Courses</h2>
          <ul>
            {enrolled.map(id => (
              <li key={id}>
                {courses.find(c => c.id === id).title} <button onClick={() => handleUnenroll(id)}>Unenroll</button>
              </li>
            ))}
          </ul>
        </div>
        <div className="teacher-mode">
          <button onClick={handleTeacherModeChange}>
            {teacherMode ? 'Exit Teacher Mode' : 'Enter Teacher Mode'}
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
        </div>
      </main>
      <footer className="footer">
        <p>&copy; 2023 Course Portal</p>
      </footer>
    </div>
  );
};

export default App;
