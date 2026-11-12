import React, { useState } from 'react';
import './App.css';

const coursesData = [
  { title: 'Introduction to React', teacher: 'John Doe', hours: 10, seats: 5 },
  { title: 'Advanced JavaScript', teacher: 'Jane Smith', hours: 15, seats: 3 },
  { title: 'Web Development Basics', teacher: 'Alice Johnson', hours: 8, seats: 7 },
  { title: 'Data Structures', teacher: 'Bob Brown', hours: 12, seats: 4 },
  { title: 'Machine Learning', teacher: 'Charlie Davis', hours: 20, seats: 2 },
  { title: 'Frontend Development', teacher: 'Diana Evans', hours: 14, seats: 6 },
  { title: 'Backend Development', teacher: 'Eve Foster', hours: 16, seats: 5 },
  { title: 'Full Stack Development', teacher: 'Frank Green', hours: 25, seats: 1 }
];

function App() {
  const [courses, setCourses] = useState(coursesData);
  const [enrolledCount, setEnrolledCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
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

  const handleSearchChange = (event) => {
    setSearchQuery(event.target.value);
  };

  const handleTeacherModeChange = () => {
    setTeacherMode(!teacherMode);
  };

  const handleNewCourseChange = (event) => {
    setNewCourse({ ...newCourse, [event.target.name]: event.target.value });
  };

  const handleAddCourse = () => {
    if (newCourse.title && newCourse.teacher && newCourse.hours && newCourse.seats) {
      const newCourseData = {
        title: newCourse.title,
        teacher: newCourse.teacher,
        hours: parseInt(newCourse.hours),
        seats: parseInt(newCourse.seats),
        enrolled: false
      };
      setCourses([...courses, newCourseData]);
      setNewCourse({ title: '', teacher: '', hours: '', seats: '' });
      setTeacherMode(false);
    }
  };

  const filteredCourses = courses.filter(course => course.title.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <div className="App">
      <header>
        <h1>Course Portal</h1>
        <span>Enrolled: {enrolledCount}</span>
        <button onClick={handleTeacherModeChange}>Teacher Mode</button>
      </header>
      <input type="text" placeholder="Search courses" value={searchQuery} onChange={handleSearchChange} />
      <div className="course-list">
        {filteredCourses.map((course, index) => (
          <div key={index} className="course-card">
            <h2>{course.title}</h2>
            <p>Teacher: {course.teacher}</p>
            <p>Hours: {course.hours}</p>
            <p>Seats Left: {course.seats}</p>
            {course.seats > 0 && !course.enrolled && (
              <button onClick={() => handleEnroll(index)}>Enroll</button>
            )}
            {course.enrolled && (
              <button onClick={() => handleUnenroll(index)}>Unenroll</button>
            )}
          </div>
        ))}
      </div>
      {teacherMode && (
        <div className="teacher-mode">
          <h2>Add New Course</h2>
          <input type="text" name="title" placeholder="Title" value={newCourse.title} onChange={handleNewCourseChange} />
          <input type="text" name="teacher" placeholder="Teacher" value={newCourse.teacher} onChange={handleNewCourseChange} />
          <input type="number" name="hours" placeholder="Hours" value={newCourse.hours} onChange={handleNewCourseChange} />
          <input type="number" name="seats" placeholder="Seats" value={newCourse.seats} onChange={handleNewCourseChange} />
          <button onClick={handleAddCourse}>Add Course</button>
        </div>
      )}
      <h2>My Courses</h2>
      <div className="my-courses">
        {courses.filter(course => course.enrolled).map((course, index) => (
          <div key={index} className="course-card">
            <h2>{course.title}</h2>
            <p>Teacher: {course.teacher}</p>
            <p>Hours: {course.hours}</p>
            <p>Seats Left: {course.seats}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
