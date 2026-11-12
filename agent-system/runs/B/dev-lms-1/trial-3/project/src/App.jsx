import React, { useState } from 'react';
import './App.css';

const coursesData = [
  { title: 'Introduction to React', teacher: 'John Doe', hours: 10, seats: 5 },
  { title: 'Advanced JavaScript', teacher: 'Jane Smith', hours: 15, seats: 3 },
  { title: 'Web Development Basics', teacher: 'Alice Johnson', hours: 8, seats: 7 },
  { title: 'Data Structures', teacher: 'Bob Brown', hours: 12, seats: 4 },
  { title: 'Machine Learning', teacher: 'Charlie Davis', hours: 18, seats: 2 },
  { title: 'Frontend Development', teacher: 'Diana Evans', hours: 14, seats: 6 },
  { title: 'Backend Development', teacher: 'Evan Foster', hours: 16, seats: 5 },
  { title: 'Full Stack Development', teacher: 'Fiona Green', hours: 20, seats: 3 },
];

function App() {
  const [courses, setCourses] = useState(coursesData);
  const [searchQuery, setSearchQuery] = useState('');
  const [enrolledCount, setEnrolledCount] = useState(0);
  const [teacherMode, setTeacherMode] = useState(false);
  const [newCourse, setNewCourse] = useState({ title: '', teacher: '', hours: '', seats: '' });

  const handleEnroll = (index) => {
    if (courses[index].seats > 0) {
      const updatedCourses = [...courses];
      updatedCourses[index].seats -= 1;
      updatedCourses[index].enrolled = true;
      setCourses(updatedCourses);
      setEnrolledCount(enrolledCount + 1);
    }
  };

  const handleUnenroll = (index) => {
    const updatedCourses = [...courses];
    updatedCourses[index].seats += 1;
    updatedCourses[index].enrolled = false;
    setCourses(updatedCourses);
    setEnrolledCount(enrolledCount - 1);
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const handleAddCourse = () => {
    if (newCourse.title && newCourse.teacher && newCourse.hours && newCourse.seats) {
      const newCourseData = {
        title: newCourse.title,
        teacher: newCourse.teacher,
        hours: parseInt(newCourse.hours),
        seats: parseInt(newCourse.seats),
        enrolled: false,
      };
      setCourses([...courses, newCourseData]);
      setNewCourse({ title: '', teacher: '', hours: '', seats: '' });
      setTeacherMode(false);
    }
  };

  const filteredCourses = courses.filter((course) =>
    course.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="App">
      <header>
        <h1>Course Portal</h1>
        <span>Enrolled: {enrolledCount}</span>
      </header>
      <div className="search">
        <input type="text" placeholder="Search courses..." onChange={handleSearchChange} />
      </div>
      <div className="course-list">
        {filteredCourses.map((course, index) => (
          <div key={index} className="course-card">
            <h2>{course.title}</h2>
            <p>Teacher: {course.teacher}</p>
            <p>Hours: {course.hours}</p>
            <p>Seats Left: {course.seats}</p>
            {course.enrolled ? (
              <button onClick={() => handleUnenroll(index)}>Unenroll</button>
            ) : (
              <button onClick={() => handleEnroll(index)} disabled={course.seats === 0}>
                Enroll
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="my-courses">
        <h2>My Courses</h2>
        {courses
          .filter((course) => course.enrolled)
          .map((course, index) => (
            <div key={index} className="course-card">
              <h2>{course.title}</h2>
              <p>Teacher: {course.teacher}</p>
              <p>Hours: {course.hours}</p>
              <p>Seats Left: {course.seats}</p>
            </div>
          ))}
      </div>
      <div className="teacher-mode">
        <button onClick={() => setTeacherMode(!teacherMode)}>
          {teacherMode ? 'Exit Teacher Mode' : 'Teacher Mode'}
        </button>
        {teacherMode && (
          <div className="new-course-form">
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
            <button onClick={handleAddCourse}>Add Course</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
