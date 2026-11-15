import React, { useState } from 'react';
import questions from './data/questions';

const App = () => {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [score, setScore] = useState(0);
  const [showResult, setShowResult] = useState(false);

  const handleAnswer = (answer) => {
    const correctAnswer = questions[currentQuestion].correctAnswer;
    if (answer === correctAnswer) {
      setScore(score + 1);
    }
    setCurrentQuestion(currentQuestion + 1);
  };

  const handleNext = () => {
    setCurrentQuestion(currentQuestion + 1);
  };

  const handleRestart = () => {
    setCurrentQuestion(0);
    setScore(0);
    setShowResult(false);
  };

  const currentQuestionData = questions[currentQuestion];

  return (
    <div className="app">
      <header className="header">
        <h1>Question {currentQuestion + 1} of 8</h1>
        <p>Score: {score}</p>
      </header>
      <main className="main">
        {showResult ? (
          <div className="result">
            <h2>Final Score: {score}</h2>
            <button onClick={handleRestart}>Restart</button>
          </div>
        ) : (
          <>
            <p>{currentQuestionData.question}</p>
            <button onClick={() => handleAnswer(questions[currentQuestion].answers[0])}>A) {questions[currentQuestion].answers[0]}</button>
            <button onClick={() => handleAnswer(questions[currentQuestion].answers[1])}>B) {questions[currentQuestion].answers[1]}</button>
            <button onClick={() => handleAnswer(questions[currentQuestion].answers[2])}>C) {questions[currentQuestion].answers[2]}</button>
            <button onClick={() => handleAnswer(questions[currentQuestion].answers[3])}>D) {questions[currentQuestion].answers[3]}</button>
            {currentQuestion < questions.length - 1 && <button onClick={handleNext}>Next</button>}
          </>
        )}
      </main>
      <footer className="footer">
        <p>&copy; 2023 Quiz App</p>
      </footer>
    </div>
  );
};

export default App;
