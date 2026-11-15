import React, { useState } from 'react';
import questions from './data/questions';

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
      <div className="header">
        <p>Question {currentQuestion + 1} of 8</p>
        <p>Score: {score}</p>
      </div>
      <div className="question">
        <p>{questions[currentQuestion].question}</p>
        <div className="answers">
          {questions[currentQuestion].answers.map((answer, index) => (
            <button key={index} onClick={() => handleAnswer(answer)}>
              {answer}
            </button>
          ))}
        </div>
      </div>
      {currentQuestion < questions.length - 1 && (
        <button onClick={handleNext}>Next</button>
      )}
    </div>
  );
};

export default App;
