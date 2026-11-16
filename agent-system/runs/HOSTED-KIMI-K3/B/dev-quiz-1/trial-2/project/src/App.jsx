import { useState } from 'react';
import './App.css';

const questions = [
  {
    question: 'What is the capital of France?',
    answers: ['London', 'Berlin', 'Paris', 'Madrid'],
    correct: 2,
  },
  {
    question: 'Which planet is known as the Red Planet?',
    answers: ['Venus', 'Mars', 'Jupiter', 'Saturn'],
    correct: 1,
  },
  {
    question: 'What is 7 × 8?',
    answers: ['54', '56', '63', '48'],
    correct: 1,
  },
  {
    question: 'Which language runs in a web browser?',
    answers: ['Python', 'Java', 'C', 'JavaScript'],
    correct: 3,
  },
  {
    question: 'What is the largest ocean on Earth?',
    answers: ['Atlantic', 'Indian', 'Pacific', 'Arctic'],
    correct: 2,
  },
  {
    question: 'How many sides does a hexagon have?',
    answers: ['5', '6', '7', '8'],
    correct: 1,
  },
  {
    question: 'What is the chemical symbol for gold?',
    answers: ['Ag', 'Fe', 'Au', 'Pb'],
    correct: 2,
  },
  {
    question: 'Which year did the first Moon landing occur?',
    answers: ['1965', '1969', '1972', '1975'],
    correct: 1,
  },
];

const LABELS = ['A', 'B', 'C', 'D'];

export default function App() {
  const [current, setCurrent] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState(null);
  const [finished, setFinished] = useState(false);

  const q = questions[current];
  const answered = selected !== null;

  function handleAnswer(index) {
    if (answered) return;
    setSelected(index);
    if (index === q.correct) {
      setScore((s) => s + 1);
    }
  }

  function handleNext() {
    if (current + 1 >= questions.length) {
      setFinished(true);
    } else {
      setCurrent((c) => c + 1);
      setSelected(null);
    }
  }

  function handleRestart() {
    setCurrent(0);
    setScore(0);
    setSelected(null);
    setFinished(false);
  }

  if (finished) {
    return (
      <div className="app">
        <div className="result-panel">
          <h1>Quiz Complete!</h1>
          <p className="final-score">
            Your score: {score} / {questions.length}
          </p>
          <button className="btn btn-restart" onClick={handleRestart}>
            Restart
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="quiz-header">
        <span>
          Question {current + 1} of {questions.length}
        </span>
        <span>Score: {score}</span>
      </header>

      <div className="question-card">
        <p className="question-text">{q.question}</p>

        <div className="answers">
          {q.answers.map((answer, i) => {
            let cls = 'btn btn-answer';
            if (answered) {
              if (i === q.correct) cls += ' correct';
              else if (i === selected) cls += ' wrong';
              else cls += ' dimmed';
            }
            return (
              <button
                key={i}
                className={cls}
                onClick={() => handleAnswer(i)}
                disabled={answered}
              >
                <span className="answer-label">{LABELS[i]}</span>
                <span className="answer-text">{answer}</span>
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="feedback-area">
            <p className={`feedback ${selected === q.correct ? 'feedback-correct' : 'feedback-wrong'}`}>
              {selected === q.correct ? 'Correct' : 'Wrong'}
            </p>
            <button className="btn btn-next" onClick={handleNext}>
              {current + 1 >= questions.length ? 'See Results' : 'Next'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
