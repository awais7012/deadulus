import React, { useState } from 'react';
import './App.css';

const courses = [
  { title: 'Introduction to React', teacher: 'John Doe', hours: 10, seats: 5 },
  { title: 'Advanced JavaScript', teacher: 'Jane Smith', hours: 15, seats: 3 },
  { title: 'Web Development Basics', teacher: 'Alice Johnson', hours: 8, seats: 7 },
  { title: 'Data Structures', teacher: 'Bob Brown', hours: 12, seats: 4 },
  { title: 'Machine Learning', teacher: 'Charlie Davis', hours: 18, seats: 2 },
  { title: 'Frontend Optimization', teacher: 'Diana Evans', hours: 10, seats: 6 },
  { title: 'Backend Development', teacher: 'Evan Foster', hours: 14, seats: 5 },
  { title: 'Full Stack Development', teacher: 'Fiona Green', hours: 20, seats: 3 },
];

function App() {
  const [enrolledCount, setEnrolledCount] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [teacherMode, setTeacherMode] = useState(false);
  const [enrolledCourses, setEnrolledCourses] = useState([]);

  const filteredCourses = courses.filter(course =>
    course.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const enrollCourse = (course) => {
    if (course.seats > 0) {
      setEnrolledCount(enrolledCount + 1);
      setEnrolledCourses([...enrolledCourses, course]);
      course.seats -= 1;
    }
  };

  const unenrollCourse = (course) => {
    setEnrolledCount(enrolledCount - 1);
    setEnrolledCourses(enrolledCourses.filter(c => c !== course));
    course.seats += 1;
  };

  const addCourse = (newCourse) => {
    courses.push(newCourse);
    setTeacherMode(false);
  };

  return (
    <div className="App">
      <header>
        <h1>Course Portal</h1>
        <span>Enrolled: {enrolledCount}</span>
      </header>
      <div className="search">
        <input
          type="text"
          placeholder="Search courses..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>
      <div className="course-list">
        {filteredCourses.map((course, index) => (
          <div key={index} className="course-card">
            <h2>{course.title}</h2>
            <p>Teacher: {course.teacher}</p>
            <p>Hours: {course.hours}</p>
            <p>Seats Left: {course.seats}</p>
            {course.seats > 0 ? (
              <button onClick={() => enrollCourse(course)}>Enroll</button>
            ) : (
              <span>Full</span>
            )}
          </div>
        ))}
      </div>
      <div className="my-courses">
        <h2>My Courses</h2>
        {enrolledCourses.map((course, index) => (
          <div key={index} className="course-card">
            <h2>{course.title}</h2>
            <p>Teacher: {course.teacher}</p>
            <p>Hours: {course.hours}</p>
            <button onClick={() => unenrollCourse(course)}>Unenroll</button>
          </div>
        ))}
      </div>
      <div className="teacher-mode">
        <button onClick={() => setTeacherMode(!teacherMode)}>
          {teacherMode ? 'Exit Teacher Mode' : 'Teacher Mode'}
        </button>
        {teacherMode && (
          <form onSubmit={(e) => {
            e.preventDefault();
            const newCourse = {
              title: e.target.title.value,
              teacher: e.target.teacher.value,
              hours: parseInt(e.target.hours.value),
              seats: parseInt(e.target.seats.value),
            };
            addCourse(newCourse);
            e.target.reset();
          }}>
            <input type="text" name="title" placeholder="Course Title" required />
            <input type="text" name="teacher" placeholder="Teacher Name" required />
            <input type="number" name="hours" placeholder="Hours" required />
            <input type="number" name="seats" placeholder="Seats" required />
            <button type="submit">Add Course</button>
          </form>
        )}
      </div>
    </div>
  );
}

export default App;
