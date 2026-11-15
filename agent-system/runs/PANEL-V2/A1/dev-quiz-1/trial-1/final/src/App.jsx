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
    setShowResult(false);
    setSelectedAnswer(null);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Question {currentQuestion + 1} of {questions.length}</h1>
        <p>Score: {score}</p>
      </header>
      <main className="main">
        {showResult ? (
          <div className="result">
            <h2>Final Score: {score}</h2>
            <button onClick={handleRestart}>Restart</button>
          </div>
        ) : (
          <div>
            <p>{questions[currentQuestion].question}</p>
            <button
              onClick={() => handleAnswer(questions[currentQuestion].answers[0])}
              disabled={selectedAnswer !== null}
            >
              {questions[currentQuestion].answers[0]}
            </button>
            <button
              onClick={() => handleAnswer(questions[currentQuestion].answers[1])}
              disabled={selectedAnswer !== null}
            >
              {questions[currentQuestion].answers[1]}
            </button>
            <button
              onClick={() => handleAnswer(questions[currentQuestion].answers[2])}
              disabled={selectedAnswer !== null}
            >
              {questions[currentQuestion].answers[2]}
            </button>
            <button
              onClick={() => handleAnswer(questions[currentQuestion].answers[3])}
              disabled={selectedAnswer !== null}
            >
              {questions[currentQuestion].answers[3]}
            </button>
            {selectedAnswer && (
              <p className="answer-feedback">
                {selectedAnswer === questions[currentQuestion].correctAnswer
                  ? "Correct"
                  : "Wrong"}
              </p>
            )}
            <button onClick={handleNext} disabled={!selectedAnswer}>
              Next
            </button>
          </div>
        )}
      </main>
      <footer className="footer">
        <p>&copy; 2023 Quiz App</p>
      </footer>
    </div>
  );
};

export default App;
