import React, { useState } from 'react';
import questions from './data/questions';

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

  const isLastQuestion = index === questions.length - 1;

  return (
    <div className="App">
      <header className="App-header">
        <h1>Question {index + 1} of {questions.length}</h1>
        <p>Score: {score}</p>
      </header>
      <main className="App-main">
        {isLastQuestion ? (
          <div className="Result">
            <h2>Final Score: {score}</h2>
            <button onClick={restart}>Restart</button>
          </div>
        ) : (
          <>
            <p>{questions[index].question}</p>
            <button onClick={() => answer('A')}>A</button>
            <button onClick={() => answer('B')}>B</button>
            <button onClick={() => answer('C')}>C</button>
            <button onClick={() => answer('D')}>D</button>
            {picked !== null && <p>{picked === questions[index].correct ? 'Correct' : 'Wrong'}</p>}
            {picked !== null && <button onClick={next}>Next</button>}
          </>
        )}
      </main>
      <footer className="App-footer">
        <p>© 2023 Quiz App</p>
      </footer>
    </div>
  );
};

export default App;
