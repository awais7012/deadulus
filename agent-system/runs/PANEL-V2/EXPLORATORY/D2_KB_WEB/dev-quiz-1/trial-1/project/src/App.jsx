import React, { useState } from 'react';
import questions from './data/questions';

const App = () => {
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState(null);

  const question = questions[index];

  const answer = (choice) => {
    if (picked !== null) return;
    setPicked(choice);
    if (choice === question.correct) setScore(s => s + 1);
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

  const isLastQuestion = index === questions.length - 1;

  return (
    <div className="App">
      <header>
        <h1>Question {index + 1} of {questions.length}</h1>
        <p>Score: {score}</p>
      </header>
      <main>
        {picked !== null ? (
          <div>
            <p>{picked === question.correct ? 'Correct' : 'Wrong'}</p>
            <button onClick={next}>Next</button>
          </div>
        ) : (
          <div>
            <p>{question.question}</p>
            <button onClick={() => answer('A')}>A</button>
            <button onClick={() => answer('B')}>B</button>
            <button onClick={() => answer('C')}>C</button>
            <button onClick={() => answer('D')}>D</button>
          </div>
        )}
      </main>
      {isLastQuestion && (
        <footer>
          <p>Final Score: {score}</p>
          <button onClick={restart}>Restart</button>
        </footer>
      )}
    </div>
  );
};

export default App;
