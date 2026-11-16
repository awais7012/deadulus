import { useState } from 'react';
import './App.css';

const questions = [
  {
    text: "What is the capital of France?",
    options: ["London", "Berlin", "Paris", "Madrid"],
    correct: 2
  },
  {
    text: "Which planet is known as the Red Planet?",
    options: ["Venus", "Mars", "Jupiter", "Saturn"],
    correct: 1
  },
  {
    text: "What is 7 × 8?",
    options: ["54", "56", "63", "48"],
    correct: 1
  },
  {
    text: "Who painted the Mona Lisa?",
    options: ["Vincent van Gogh", "Pablo Picasso", "Leonardo da Vinci", "Claude Monet"],
    correct: 2
  },
  {
    text: "What is the largest ocean on Earth?",
    options: ["Atlantic Ocean", "Indian Ocean", "Arctic Ocean", "Pacific Ocean"],
    correct: 3
  },
  {
    text: "Which element has the chemical symbol 'O'?",
    options: ["Gold", "Oxygen", "Osmium", "Iron"],
    correct: 1
  },
  {
    text: "In which year did the Titanic sink?",
    options: ["1912", "1905", "1920", "1898"],
    correct: 0
  },
  {
    text: "What is the smallest prime number?",
    options: ["0", "1", "2", "3"],
    correct: 2
  }
];

function App() {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [showResult, setShowResult] = useState(false);

  const question = questions[currentQuestion];
  const isLastQuestion = currentQuestion === questions.length - 1;

  const handleAnswer = (index) => {
    if (selectedAnswer !== null) return; // Prevent double counting
    
    setSelectedAnswer(index);
    if (index === question.correct) {
      setScore(score + 1);
    }
  };

  const handleNext = () => {
    if (isLastQuestion) {
      setShowResult(true);
    } else {
      setCurrentQuestion(currentQuestion + 1);
      setSelectedAnswer(null);
    }
  };

  const handleRestart = () => {
    setCurrentQuestion(0);
    setScore(0);
    setSelectedAnswer(null);
    setShowResult(false);
  };

  if (showResult) {
    return (
      <div className="quiz-container">
        <div className="result-panel">
          <h1>Quiz Complete!</h1>
          <p className="final-score">Your Score: {score} / {questions.length}</p>
          <button className="restart-btn" onClick={handleRestart}>
            Restart Quiz
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="quiz-container">
      <header className="quiz-header">
        <div className="question-counter">
          Question {currentQuestion + 1} of {questions.length}
        </div>
        <div className="score-display">
          Score: {score}
        </div>
      </header>

      <main className="question-section">
        <h2 className="question-text">{question.text}</h2>
        
        <div className="options-grid">
          {question.options.map((option, index) => {
            const letter = String.fromCharCode(65 + index); // A, B, C, D
            let buttonClass = "option-btn";
            
            if (selectedAnswer !== null) {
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
                onClick={() => handleAnswer(index)}
                disabled={selectedAnswer !== null}
              >
                <span className="option-letter">{letter}</span>
                <span className="option-text">{option}</span>
              </button>
            );
          })}
        </div>

        {selectedAnswer !== null && (
          <div className="feedback-section">
            <div className={`feedback ${selectedAnswer === question.correct ? 'correct' : 'wrong'}`}>
              {selectedAnswer === question.correct ? "Correct!" : "Wrong!"}
            </div>
            <button className="next-btn" onClick={handleNext}>
              {isLastQuestion ? "See Results" : "Next"}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
