import { useState } from 'react';
import { questions } from './data.js';

export default function App() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [isFinished, setIsFinished] = useState(false);

  const currentQuestion = questions[currentIndex];
  const isLastQuestion = currentIndex === questions.length - 1;
  const hasAnswered = selectedAnswer !== null;

  const handleAnswerClick = (optionIndex) => {
    if (hasAnswered) return;

    setSelectedAnswer(optionIndex);
    if (optionIndex === currentQuestion.correctIndex) {
      setScore((prev) => prev + 1);
    }
  };

  const handleNext = () => {
    if (isLastQuestion) {
      setIsFinished(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
      setSelectedAnswer(null);
    }
  };

  const handleRestart = () => {
    setCurrentIndex(0);
    setScore(0);
    setSelectedAnswer(null);
    setIsFinished(false);
  };

  const getButtonClass = (index) => {
    let className = 'answer-btn';
    if (hasAnswered) {
      className += ' disabled';
      if (index === currentQuestion.correctIndex) {
        className += ' correct';
      } else if (index === selectedAnswer) {
        className += ' wrong';
      }
    }
    return className;
  };

  const getFeedback = () => {
    if (!hasAnswered) return null;
    const isCorrect = selectedAnswer === currentQuestion.correctIndex;
    return (
      <div className={`feedback ${isCorrect ? 'feedback-correct' : 'feedback-wrong'}`} role="alert">
        {isCorrect ? 'Correct' : 'Wrong'}
      </div>
    );
  };

  if (isFinished) {
    return (
      <div className="app">
        <header className="header">
          <div className="container header-content">
            <h1>Quiz Result</h1>
          </div>
        </header>
        <main className="container main">
          <div className="card result-card">
            <div className="result-icon" aria-hidden="true">🏁</div>
            <h2>Quiz Complete!</h2>
            <p className="result-score">
              You scored <strong>{score}</strong> out of <strong>{questions.length}</strong>
            </p>
            <p className="result-message">
              {score === questions.length 
                ? "Perfect score! Excellent work." 
                : score >= questions.length / 2 
                  ? "Good job! You passed." 
                  : "Keep practicing to improve your score."}
            </p>
            <button className="btn btn-primary" onClick={handleRestart}>
              Restart Quiz
            </button>
          </div>
        </main>
        <footer className="footer">
          <div className="container">
            <p>React Quiz App</p>
          </div>
        </footer>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div className="container header-content">
          <div className="quiz-meta">
            <span className="question-counter">Question {currentIndex + 1} of {questions.length}</span>
            <span className="score-display">Score: {score}</span>
          </div>
          <div className="progress-bar" aria-hidden="true">
            <div 
              className="progress-fill" 
              style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
            />
          </div>
        </div>
      </header>

      <main className="container main">
        <div className="card question-card">
          <h2 className="question-text">{currentQuestion.question}</h2>
          
          <div className="answers-grid">
            {currentQuestion.options.map((option, index) => (
              <button
                key={index}
                className={getButtonClass(index)}
                onClick={() => handleAnswerClick(index)}
                disabled={hasAnswered}
              >
                <span className="answer-letter">{String.fromCharCode(65 + index)}</span>
                <span className="answer-text">{option}</span>
              </button>
            ))}
          </div>

          {getFeedback()}

          {hasAnswered && (
            <div className="actions">
              <button className="btn btn-primary" onClick={handleNext}>
                {isLastQuestion ? 'See Results' : 'Next Question'}
              </button>
            </div>
          )}
        </div>
      </main>

      <footer className="footer">
        <div className="container">
          <p>Select an answer to continue</p>
        </div>
      </footer>
    </div>
  );
}
