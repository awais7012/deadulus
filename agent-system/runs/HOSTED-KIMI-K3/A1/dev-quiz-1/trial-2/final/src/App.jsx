import { useState } from 'react';
import { questions } from './data.js';

export default function App() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [isFinished, setIsFinished] = useState(false);

  const question = questions[currentIndex];
  const totalQuestions = questions.length;
  const hasAnswered = selectedAnswer !== null;

  function handleAnswer(letter) {
    if (hasAnswered) return; // answering twice must not count twice
    setSelectedAnswer(letter);
    if (letter === question.correct) {
      setScore((s) => s + 1);
    }
  }

  function handleNext() {
    if (currentIndex + 1 >= totalQuestions) {
      setIsFinished(true);
    } else {
      setCurrentIndex((i) => i + 1);
      setSelectedAnswer(null);
    }
  }

  function handleRestart() {
    setCurrentIndex(0);
    setScore(0);
    setSelectedAnswer(null);
    setIsFinished(false);
  }

  return (
    <div className="app">
      <header className="header">
        <div className="container header-inner">
          <span className="brand">Quick Quiz</span>
          <div className="header-stats">
            <span className="stat">
              Question {Math.min(currentIndex + 1, totalQuestions)} of {totalQuestions}
            </span>
            <span className="stat stat-score">Score: {score}</span>
          </div>
        </div>
      </header>

      <main className="container main">
        {isFinished ? (
          <section className="card result-card" aria-live="polite">
            <div className="result-emoji" aria-hidden="true">
              {score >= 6 ? '🏆' : score >= 4 ? '👍' : '📚'}
            </div>
            <h1 className="result-title">Quiz complete!</h1>
            <p className="result-score">
              You scored <strong>{score}</strong> out of {totalQuestions}
            </p>
            <p className="result-message">
              {score === totalQuestions
                ? 'A perfect score — outstanding work!'
                : score >= 6
                ? 'Great job! You really know your stuff.'
                : score >= 4
                ? 'Not bad — a little more practice will go a long way.'
                : 'Keep at it! Try again and watch your score climb.'}
            </p>
            <button type="button" className="btn btn-primary" onClick={handleRestart}>
              Restart quiz
            </button>
          </section>
        ) : (
          <section className="card quiz-card">
            <h1 className="question-text">{question.text}</h1>

            <div className="answers">
              {question.answers.map((answer) => {
                const isSelected = selectedAnswer === answer.letter;
                const isCorrect = answer.letter === question.correct;
                let className = 'answer-btn';
                if (hasAnswered && isCorrect) className += ' answer-correct';
                if (hasAnswered && isSelected && !isCorrect) className += ' answer-wrong';

                return (
                  <button
                    key={answer.letter}
                    type="button"
                    className={className}
                    onClick={() => handleAnswer(answer.letter)}
                    disabled={hasAnswered}
                  >
                    <span className="answer-letter">{answer.letter}</span>
                    <span className="answer-label">{answer.label}</span>
                  </button>
                );
              })}
            </div>

            {hasAnswered && (
              <div className="feedback-row" aria-live="polite">
                <p
                  className={
                    selectedAnswer === question.correct
                      ? 'feedback feedback-correct'
                      : 'feedback feedback-wrong'
                  }
                >
                  {selectedAnswer === question.correct
                    ? 'Correct! Well done.'
                    : `Wrong — the correct answer was ${question.correct}.`}
                </p>
                <button type="button" className="btn btn-primary" onClick={handleNext}>
                  {currentIndex + 1 === totalQuestions ? 'See results' : 'Next'}
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="footer">
        <div className="container">
          <p className="footer-text">Eight quick questions — no sign-up, no pressure.</p>
        </div>
      </footer>
    </div>
  );
}
