import React, { useState } from 'react';
import { questions } from './data/questions';

const App = () => {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [score, setScore] = useState(0);
  const [showResult, setShowResult] = useState(false);

  const handleAnswer = (answer) => {
    if (answer === questions[currentQuestion].correct) {
      setScore(score + 1);
    }
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
    } else {
      setShowResult(true);
    }
  };

  const handleRestart = () => {
    setCurrentQuestion(0);
    setScore(0);
    setShowResult(false);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Quiz App</h1>
        <p>Question {currentQuestion + 1} of {questions.length}</p>
        <p>Score: {score}</p>
      </header>
      <main className="main">
        {showResult ? (
          <div className="result">
            <h2>Quiz Completed!</h2>
            <p>Your score: {score}</p>
            <button onClick={handleRestart}>Restart</button>
          </div>
        ) : (
          <>
            <div className="question">
              <p>{questions[currentQuestion].question}</p>
            </div>
            <div className="answers">
              {questions[currentQuestion].answers.map((answer, index) => (
                <button key={index} onClick={() => handleAnswer(answer)}>
                  {answer}
                </button>
              ))}
            </div>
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
