import React, { useState } from 'react';
import { questions } from './data';

const App = () => {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [score, setScore] = useState(0);
  const [showResult, setShowResult] = useState(false);

  const handleAnswer = (answer) => {
    if (answer === questions[currentQuestion].correctAnswer) {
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

  if (showResult) {
    return (
      <div className="container">
        <h1>Quiz Result</h1>
        <p>Final Score: {score}</p>
        <button onClick={handleRestart}>Restart</button>
      </div>
    );
  }

  if (currentQuestion >= questions.length) {
    setShowResult(true);
    return null;
  }

  return (
    <div className="container">
      <header>
        <h1>Question {currentQuestion + 1} of {questions.length}</h1>
        <p>Score: {score}</p>
      </header>
      <main>
        <p>{questions[currentQuestion].question}</p>
        <button onClick={() => handleAnswer(questions[currentQuestion].answers[0])}>A) {questions[currentQuestion].answers[0]}</button>
        <button onClick={() => handleAnswer(questions[currentQuestion].answers[1])}>B) {questions[currentQuestion].answers[1]}</button>
        <button onClick={() => handleAnswer(questions[currentQuestion].answers[2])}>C) {questions[currentQuestion].answers[2]}</button>
        <button onClick={() => handleAnswer(questions[currentQuestion].answers[3])}>D) {questions[currentQuestion].answers[3]}</button>
      </main>
      {currentQuestion < questions.length - 1 && <button onClick={handleNext}>Next</button>}
    </div>
  );
};

export default App;
