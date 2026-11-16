import React, { useState } from 'react';
import { Container, Section, Stack, Button } from '@/components/ui';
import { questions } from './data';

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
        <Section size="normal" subtitle="Quiz Result">
          <Stack gap={4}>
            <p>Final Score: {score}</p>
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
      <Section size="normal" subtitle="Question">
        <Stack gap={4}>
          <p>Question {currentQuestion + 1} of 8</p>
          <p>Score: {score}</p>
          <p>{questions[currentQuestion].question}</p>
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
            <p>
              {selectedAnswer === questions[currentQuestion].correctAnswer
                ? 'Correct'
                : 'Wrong'}
            </p>
          )}
          {selectedAnswer !== null && (
            <Button variant="primary" onClick={handleNext}>
              Next
            </Button>
          )}
        </Stack>
      </Section>
    </Container>
  );
};

export default Quiz;
