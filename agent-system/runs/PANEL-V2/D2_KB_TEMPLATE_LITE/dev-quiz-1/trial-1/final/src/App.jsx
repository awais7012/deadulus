import React, { useState } from 'react';
import { questions } from './data/questions';
import { Container, Section, Stack, Button } from '@/components/ui';

const Quiz = () => {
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
    setSelectedAnswer(null);
    setShowResult(false);
  };

  if (showResult) {
    return (
      <Container width="lg">
        <Section size="normal" subtitle="Quiz Result">
          <Stack gap={4}>
            <div>
              <h1>Final Score: {score}</h1>
            </div>
            <Button variant="primary" onClick={handleRestart}>
              Restart
            </Button>
          </Stack>
        </Section>
      </Container>
    );
  }

  return (
    <Container width="lg">
      <Section size="normal" subtitle="Quiz">
        <Stack gap={4}>
          <div>
            <h1>Question {currentQuestion + 1} of {questions.length}</h1>
            <p>{questions[currentQuestion].question}</p>
          </div>
          <Stack gap={2}>
            {questions[currentQuestion].answers.map((answer, index) => (
              <Button
                key={index}
                variant="primary"
                onClick={() => handleAnswer(answer)}
                disabled={selectedAnswer !== null}
              >
                {answer}
              </Button>
            ))}
          </Stack>
          {selectedAnswer !== null && (
            <div>
              {selectedAnswer === questions[currentQuestion].correctAnswer ? (
                <p>Correct</p>
              ) : (
                <p>Wrong</p>
              )}
            </div>
          )}
          <Button variant="primary" onClick={handleNext} disabled={selectedAnswer === null}>
            Next
          </Button>
        </Stack>
      </Section>
    </Container>
  );
};

const App = () => (
  <Quiz />
);

export default App;
