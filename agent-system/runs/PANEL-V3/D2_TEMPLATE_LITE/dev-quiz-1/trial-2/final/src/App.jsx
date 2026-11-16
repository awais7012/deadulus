import React, { useState } from 'react';
import { Container, Section, Stack, Button } from '@/components/ui';
import questions from './data.js';

const App = () => {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [showResult, setShowResult] = useState(false);

  const handleAnswer = (answer) => {
    setSelectedAnswer(answer);
    if (answer === questions[currentQuestion].correctAnswer) {
      setScore(score + 1);
    }
  };

  const handleNext = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
      setSelectedAnswer(null);
    } else {
      setShowResult(true);
    }
  };

  const handleRestart = () => {
    setCurrentQuestion(0);
    setScore(0);
    setShowResult(false);
    setSelectedAnswer(null);
  };

  return (
    <Container width="lg">
      <Section size="normal" id="quiz">
        <Stack gap={4}>
          <div>
            <h1>Question {currentQuestion + 1} of 8</h1>
            <p>Score: {score}</p>
          </div>
          {showResult ? (
            <div>
              <h2>Quiz Completed!</h2>
              <p>Your final score is {score} out of 8.</p>
              <Button variant="primary" onClick={handleRestart}>
                Restart
              </Button>
            </div>
          ) : (
            <>
              <p>{questions[currentQuestion].question}</p>
              <Stack gap={2}>
                <Button
                  variant="primary"
                  onClick={() => handleAnswer(questions[currentQuestion].answers[0])}
                  disabled={selectedAnswer !== null}
                >
                  A) {questions[currentQuestion].answers[0]}
                </Button>
                <Button
                  variant="primary"
                  onClick={() => handleAnswer(questions[currentQuestion].answers[1])}
                  disabled={selectedAnswer !== null}
                >
                  B) {questions[currentQuestion].answers[1]}
                </Button>
                <Button
                  variant="primary"
                  onClick={() => handleAnswer(questions[currentQuestion].answers[2])}
                  disabled={selectedAnswer !== null}
                >
                  C) {questions[currentQuestion].answers[2]}
                </Button>
                <Button
                  variant="primary"
                  onClick={() => handleAnswer(questions[currentQuestion].answers[3])}
                  disabled={selectedAnswer !== null}
                >
                  D) {questions[currentQuestion].answers[3]}
                </Button>
              </Stack>
              {selectedAnswer !== null && (
                <p>{selectedAnswer === questions[currentQuestion].correctAnswer ? 'Correct' : 'Wrong'}</p>
              )}
              {selectedAnswer !== null && <Button variant="primary" onClick={handleNext}>
                Next
              </Button>}
            </>
          )}
        </Stack>
      </Section>
    </Container>
  );
};

export default App;
