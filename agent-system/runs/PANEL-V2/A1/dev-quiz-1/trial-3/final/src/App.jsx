import React, { useState } from 'react';
import { questions } from './data.js';

const App = () => {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [showResult, setShowResult] = useState(false);

  const handleAnswer = (answer) => {
    setSelectedAnswer(answer);
    if (answer === questions[currentQuestion].correctAnswer) {
      setScore(score + 1);
    }
  };

  const handleNext = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
      setSelectedAnswer(null);
    } else {
      setShowResult(true);
    }
  };

  const handleRestart = () => {
    setCurrentQuestion(0);
    setScore(0);
    setSelectedAnswer(null);
    setShowResult(false);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Question {currentQuestion + 1} of 8</h1>
        <p>Score: {score}</p>
      </header>
      <main className="main">
        {showResult ? (
          <div className="result">
            <p>Final Score: {score}</p>
            <button onClick={handleRestart}>Restart</button>
          </div>
        ) : (
          <>
            <p>{questions[currentQuestion].question}</p>
            <div className="answers">
              {questions[currentQuestion].answers.map((answer, index) => (
                <button
                  key={index}
                  onClick={() => handleAnswer(answer)}
                  disabled={selectedAnswer !== null}
                >
                  {answer}
                </button>
              ))}
            </div>
            {selectedAnswer !== null && (
              <p className="feedback">
                {selectedAnswer === questions[currentQuestion].correctAnswer
                  ? 'Correct'
                  : 'Wrong'}
              </p>
            )}
            <button
              onClick={handleNext}
              disabled={selectedAnswer === null}
            >
              Next
            </button>
          </>
        )}
      </main>
      <footer className="footer">
        <p>© 2023 Quiz App</p>
      </footer>
    </div>
  );
};

export default App;
