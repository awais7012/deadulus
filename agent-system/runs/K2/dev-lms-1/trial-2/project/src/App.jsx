import React, { useState } from 'react';
import { courses } from './data';

const App = () => {
  const [search, setSearch] = useState('');
  const [teacherMode, setTeacherMode] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: '', teacher: '', hours: '', seats: '' });
  const [enrolled, setEnrolled] = useState([]);
  const [courseList, setCourseList] = useState(courses);

  const enroll = (course) => {
    if (course.seats > 0) {
      setEnrolled([...enrolled, course]);
      setCourseList(courseList.map(c => c.id === course.id ? { ...c, seats: c.seats - 1 } : c));
      document.getElementById(`enroll-${course.id}`).textContent = 'Unenroll';
      document.getElementById(`enroll-${course.id}`).disabled = false;
    }
  };

  const unenroll = (course) => {
    setEnrolled(enrolled.filter(c => c.id !== course.id));
    setCourseList(courseList.map(c => c.id === course.id ? { ...c, seats: c.seats + 1 } : c));
    document.getElementById(`enroll-${course.id}`).textContent = 'Enroll';
    document.getElementById(`enroll-${course.id}`).disabled = false;
  };

  const addCourse = () => {
    if (newCourse.title && newCourse.teacher && newCourse.hours && newCourse.seats) {
      setCourseList([...courseList, { id: Date.now(), ...newCourse }]);
      setNewCourse({ title: '', teacher: '', hours: '', seats: '' });
      setTeacherMode(false);
    }
  };

  const handleSearch = (e) => {
    setSearch(e.target.value);
    setCourseList(courses.filter(c => c.title.toLowerCase().includes(e.target.value.toLowerCase())));
  };

  return (
    <div className="app">
      <header>
        <h1>Course Portal</h1>
        <span>Enrolled: {enrolled.length}</span>
      </header>
      <main>
        <div className="search">
          <input type="text" placeholder="Search courses" value={search} onChange={handleSearch} />
        </div>
        <div className="course-list">
          {courseList.length > 0 ? (
            courseList.map(course => (
              <div key={course.id} className="course-card">
                <h2>{course.title}</h2>
                <p>Teacher: {course.teacher}</p>
                <p>Hours: {course.hours}</p>
                <p>Seats Left: {course.seats}</p>
                <button
                  id={`enroll-${course.id}`}
                  onClick={() => course.seats > 0 ? enroll(course) : unenroll(course)}
                >
                  {enrolled.some(e => e.id === course.id) ? 'Unenroll' : 'Enroll'}
                </button>
              </div>
            ))
          ) : (
            <p>Nothing here yet.</p>
          )}
        </div>
        <div className="my-courses">
          <h2>My Courses</h2>
          {enrolled.length > 0 ? (
            enrolled.map(course => (
              <div key={course.id} className="course-card">
                <h2>{course.title}</h2>
                <p>Teacher: {course.teacher}</p>
                <p>Hours: {course.hours}</p>
                <p>Seats Left: {course.seats}</p>
              </div>
            ))
          ) : (
            <p>No courses enrolled.</p>
          )}
        </div>
        <div className="teacher-mode">
          <button onClick={() => setTeacherMode(!teacherMode)}>
            {teacherMode ? 'Exit Teacher Mode' : 'Teacher Mode'}
          </button>
          {teacherMode && (
            <form onSubmit={(e) => { e.preventDefault(); addCourse(); }}>
              <input
                type="text"
                placeholder="Title"
                value={newCourse.title}
                onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })}
              />
              <input
                type="text"
                placeholder="Teacher"
                value={newCourse.teacher}
                onChange={(e) => setNewCourse({ ...newCourse, teacher: e.target.value })}
              />
              <input
                type="number"
                placeholder="Hours"
                value={newCourse.hours}
                onChange={(e) => setNewCourse({ ...newCourse, hours: e.target.value })}
              />
              <input
                type="number"
                placeholder="Seats"
                value={newCourse.seats}
                onChange={(e) => setNewCourse({ ...newCourse, seats: e.target.value })}
              />
              <button type="submit">Add Course</button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
