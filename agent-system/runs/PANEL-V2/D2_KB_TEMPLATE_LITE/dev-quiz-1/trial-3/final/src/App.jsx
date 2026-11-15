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
    setShowResult(false);
    setSelectedAnswer(null);
  };

  if (showResult) {
    return (
      <Container width="lg">
        <Section size="normal" id="result">
          <h1>Quiz Result</h1>
          <p>Score: {score}</p>
          <Button variant="primary" onClick={handleRestart}>
            Restart
          </Button>
        </Section>
      </Container>
    );
  }

  return (
    <Container width="lg">
      <Section size="normal" id="quiz">
        <h1>Question {currentQuestion + 1} of {questions.length}</h1>
        <p>Score: {score}</p>
        <p>{questions[currentQuestion].question}</p>
        <Stack gap={4}>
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
          <p>{selectedAnswer === questions[currentQuestion].correctAnswer ? 'Correct' : 'Wrong'}</p>
        )}
        <Button
          variant="primary"
          onClick={handleNext}
          disabled={selectedAnswer === null}
        >
          Next
        </Button>
      </Section>
    </Container>
  );
};

export default Quiz;
