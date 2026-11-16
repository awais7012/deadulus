import { useState } from 'react';
import { questions } from './data.js';

export default function App() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState(null); // index of chosen answer, or null
  const [finished, setFinished] = useState(false);

  const total = questions.length;
  const question = questions[currentIndex];
  const answered = selected !== null;
  const isLast = currentIndex === total - 1;

  function handleAnswer(index) {
    if (answered) return; // answering twice must not count twice
    setSelected(index);
    if (index === question.correctIndex) {
      setScore((s) => s + 1);
    }
  }

  function handleNext() {
    if (!answered) return;
    if (isLast) {
      setFinished(true);
    } else {
      setCurrentIndex((i) => i + 1);
      setSelected(null);
    }
  }

  function handleRestart() {
    setCurrentIndex(0);
    setScore(0);
    setSelected(null);
    setFinished(false);
  }

  const letters = ['A', 'B', 'C', 'D'];

  return (
    <div className="app">
      <header className="site-header">
        <div className="container header-inner">
          <span className="brand">Quick Quiz</span>
          <div className="header-stats">
            <span className="stat">
              {finished
                ? `Finished · ${total} of ${total}`
                : `Question ${currentIndex + 1} of ${total}`}
            </span>
            <span className="stat stat-score">Score: {score}</span>
          </div>
        </div>
      </header>

      <main className="container main">
        {finished ? (
          <section className="card result-card" aria-live="polite">
            <div className="result-emoji" aria-hidden="true">
              {score >= total * 0.75 ? '🏆' : score >= total / 2 ? '👏' : '📚'}
            </div>
            <h1 className="result-title">Quiz complete!</h1>
            <p className="result-score">
              You scored <strong>{score}</strong> out of <strong>{total}</strong>
            </p>
            <p className="result-message">
              {score === total
                ? 'A perfect score — outstanding work!'
                : score >= total * 0.75
                  ? 'Great job — you really know your stuff.'
                  : score >= total / 2
                    ? 'A solid effort. A little revision and you will ace it.'
                    : 'Good try! Have another go and watch your score climb.'}
            </p>
            <button type="button" className="btn btn-primary" onClick={handleRestart}>
              Restart quiz
            </button>
          </section>
        ) : (
          <section className="card quiz-card">
            <p className="question-category">{question.category}</p>
            <h1 className="question-text">{question.question}</h1>

            <div className="answers" role="group" aria-label="Answer choices">
              {question.answers.map((answer, index) => {
                let className = 'answer-btn';
                if (answered) {
                  if (index === question.correctIndex) className += ' answer-correct';
                  else if (index === selected) className += ' answer-wrong';
                  else className += ' answer-dim';
                }
                return (
                  <button
                    key={index}
                    type="button"
                    className={className}
                    onClick={() => handleAnswer(index)}
                    disabled={answered}
                  >
                    <span className="answer-letter" aria-hidden="true">
                      {letters[index]}
                    </span>
                    <span className="answer-label">{answer}</span>
                  </button>
                );
              })}
            </div>

            <div className="quiz-footer">
              <div className="feedback" aria-live="polite">
                {answered &&
                  (selected === question.correctIndex ? (
                    <p className="feedback-text feedback-correct">✓ Correct</p>
                  ) : (
                    <p className="feedback-text feedback-wrong">
                      ✗ Wrong — the correct answer was{' '}
                      {letters[question.correctIndex]}: {question.answers[question.correctIndex]}
                    </p>
                  ))}
              </div>
              {answered && (
                <button type="button" className="btn btn-primary" onClick={handleNext}>
                  {isLast ? 'See results' : 'Next question'}
                </button>
              )}
            </div>
          </section>
        )}
      </main>

      <footer className="site-footer">
        <div className="container">
          <p className="footer-text">
            Eight questions on science, geography and the world around us. No sign-up, no timer —
            just pick an answer.
          </p>
        </div>
      </footer>
    </div>
  );
}
