import { useState } from 'react';
import './App.css';

const questions = [
  {
    question: "What is the capital of France?",
    options: ["London", "Berlin", "Paris", "Madrid"],
    correct: 2
  },
  {
    question: "Which planet is known as the Red Planet?",
    options: ["Venus", "Mars", "Jupiter", "Saturn"],
    correct: 1
  },
  {
    question: "What is 2 + 2?",
    options: ["3", "4", "5", "6"],
    correct: 1
  },
  {
    question: "Who wrote 'Romeo and Juliet'?",
    options: ["Charles Dickens", "William Shakespeare", "Jane Austen", "Mark Twain"],
    correct: 1
  },
  {
    question: "What is the largest ocean on Earth?",
    options: ["Atlantic Ocean", "Indian Ocean", "Arctic Ocean", "Pacific Ocean"],
    correct: 3
  },
  {
    question: "Which element has the chemical symbol 'O'?",
    options: ["Gold", "Oxygen", "Osmium", "Oganesson"],
    correct: 1
  },
  {
    question: "What year did the Titanic sink?",
    options: ["1912", "1905", "1920", "1898"],
    correct: 0
  },
  {
    question: "Which country is home to the kangaroo?",
    options: ["New Zealand", "South Africa", "Australia", "Brazil"],
    correct: 2
  }
];

function App() {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [answered, setAnswered] = useState(false);

  const handleAnswerClick = (index) => {
    if (answered) return;
    
    setSelectedAnswer(index);
    setAnswered(true);
    
    if (index === questions[currentQuestion].correct) {
      setScore(score + 1);
    }
  };

  const handleNext = () => {
    if (currentQuestion + 1 < questions.length) {
      setCurrentQuestion(currentQuestion + 1);
      setSelectedAnswer(null);
      setAnswered(false);
    } else {
      setShowResult(true);
    }
  };

  const handleRestart = () => {
    setCurrentQuestion(0);
    setScore(0);
    setSelectedAnswer(null);
    setShowResult(false);
    setAnswered(false);
  };

  if (showResult) {
    return (
      <div className="app">
        <div className="result-panel">
          <h1>Quiz Complete!</h1>
          <p className="final-score">Final Score: {score} / {questions.length}</p>
          <button className="restart-btn" onClick={handleRestart}>
            Restart Quiz
          </button>
        </div>
      </div>
    );
  }

  const question = questions[currentQuestion];
  const letters = ['A', 'B', 'C', 'D'];

  return (
    <div className="app">
      <header className="header">
        <div className="question-counter">
          Question {currentQuestion + 1} of {questions.length}
        </div>
        <div className="score-display">
          Score: {score}
        </div>
      </header>

      <main className="quiz-container">
        <h2 className="question-text">{question.question}</h2>
        
        <div className="options-grid">
          {question.options.map((option, index) => {
            let buttonClass = "option-btn";
            if (answered) {
              if (index === question.correct) {
                buttonClass += " correct";
              } else if (index === selectedAnswer) {
                buttonClass += " wrong";
              } else {
                buttonClass += " disabled";
              }
            }
            
            return (
              <button
                key={index}
                className={buttonClass}
                onClick={() => handleAnswerClick(index)}
                disabled={answered}
              >
                <span className="option-letter">{letters[index]}</span>
                <span className="option-text">{option}</span>
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="feedback-section">
            <div className={`feedback ${selectedAnswer === question.correct ? 'correct-text' : 'wrong-text'}`}>
              {selectedAnswer === question.correct ? 'Correct!' : 'Wrong!'}
            </div>
            <button className="next-btn" onClick={handleNext}>
              {currentQuestion + 1 === questions.length ? 'See Results' : 'Next Question'}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
