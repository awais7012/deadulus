import React, { useState } from 'react';
import coursesData from './data';

const App = () => {
  const [courses, setCourses] = useState(coursesData);
  const [enrolled, setEnrolled] = useState([]);
  const [search, setSearch] = useState('');
  const [teacherMode, setTeacherMode] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: '', teacher: '', hours: '', seats: '' });

  const enroll = (course) => {
    if (course.seats > 0) {
      setCourses(courses.map(c => c.id === course.id ? { ...c, seats: c.seats - 1 } : c));
      setEnrolled([...enrolled, course]);
      setEnrolledCount(enrolledCount + 1);
    }
  };

  const unenroll = (course) => {
    setCourses(courses.map(c => c.id === course.id ? { ...c, seats: c.seats + 1 } : c));
    setEnrolled(enrolled.filter(c => c.id !== course.id));
    setEnrolledCount(enrolledCount - 1);
  };

  const handleSearchChange = (e) => setSearch(e.target.value);

  const handleNewCourseChange = (e) => setNewCourse({ ...newCourse, [e.target.name]: e.target.value });

  const addCourse = () => {
    if (newCourse.title && newCourse.teacher && newCourse.hours && newCourse.seats) {
      setCourses([...courses, { ...newCourse, id: Date.now() }]);
      setNewCourse({ title: '', teacher: '', hours: '', seats: '' });
      setTeacherMode(false);
    }
  };

  const enrolledCount = enrolled.length;

  return (
    <div className="app">
      <header>
        <h1>Course Portal</h1>
        <p>Enrolled: {enrolledCount}</p>
      </header>
      <div className="search">
        <input type="text" value={search} onChange={handleSearchChange} placeholder="Search courses..." />
      </div>
      <div className="courses">
        {courses
          .filter(course => course.title.toLowerCase().includes(search.toLowerCase()))
          .map(course => (
            <div key={course.id} className="course-card">
              <h2>{course.title}</h2>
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
      <div className="my-courses">
        <h2>My Courses</h2>
        {enrolled.length > 0 ? (
          <ul>
            {enrolled.map(course => (
              <li key={course.id}>
                {course.title} - {course.teacher} - {course.hours} hours
                <button onClick={() => unenroll(course)}>Unenroll</button>
              </li>
            ))}
          </ul>
        ) : (
          <p>No courses enrolled yet.</p>
        )}
      </div>
      <div className="teacher-mode">
        <button onClick={() => setTeacherMode(!teacherMode)}>
          {teacherMode ? 'Exit Teacher Mode' : 'Enter Teacher Mode'}
        </button>
        {teacherMode && (
          <form onSubmit={(e) => { e.preventDefault(); addCourse(); }}>
            <input type="text" name="title" value={newCourse.title} onChange={handleNewCourseChange} placeholder="Title" />
            <input type="text" name="teacher" value={newCourse.teacher} onChange={handleNewCourseChange} placeholder="Teacher" />
            <input type="number" name="hours" value={newCourse.hours} onChange={handleNewCourseChange} placeholder="Hours" />
            <input type="number" name="seats" value={newCourse.seats} onChange={handleNewCourseChange} placeholder="Seats" />
            <button type="submit">Add Course</button>
          </form>
        )}
      </div>
    </div>
  );
};

export default App;
