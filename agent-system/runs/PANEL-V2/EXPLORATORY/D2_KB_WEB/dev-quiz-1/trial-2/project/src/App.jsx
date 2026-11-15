import React, { useState } from 'react';
import { questions } from './data/questions';

const App = () => {
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState(null);

  const answer = (choice) => {
    if (picked !== null) return;
    setPicked(choice);
    if (choice === questions[index].correct) setScore(s => s + 1);
  };

  const next = () => {
    setIndex(i => i + 1);
    setPicked(null);
  };

  const restart = () => {
    setIndex(0);
    setScore(0);
    setPicked(null);
  };

  const currentQuestion = questions[index];
  const isLastQuestion = index === questions.length - 1;

  return (
    <div className="app">
      <header className="header">
        <h1>Question {index + 1} of {questions.length}</h1>
        <p>Score: {score}</p>
      </header>
      <main className="main">
        <div className="question">
          <p>{currentQuestion.question}</p>
          <button disabled={picked !== null} onClick={() => answer('A')}>A</button>
          <button disabled={picked !== null} onClick={() => answer('B')}>B</button>
          <button disabled={picked !== null} onClick={() => answer('C')}>C</button>
          <button disabled={picked !== null} onClick={() => answer('D')}>D</button>
        </div>
        {picked !== null && (
          <p className="result">{choice === currentQuestion.correct ? 'Correct' : 'Wrong'}</p>
        )}
        {isLastQuestion ? (
          <button onClick={restart}>Restart</button>
        ) : (
          <button onClick={next}>Next</button>
        )}
      </main>
      <footer className="footer">
        <p>&copy; 2023 Quiz App</p>
      </footer>
    </div>
  );
};

export default App;
