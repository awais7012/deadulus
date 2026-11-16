import React, { useState } from 'react';
import { Container, Section, Stack, Button } from '@/components/ui';
import questions from './data/questions';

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
          <Stack gap={4}>
            <h1>Quiz Result</h1>
            <p>Score: {score} out of {questions.length}</p>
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
      <Section size="normal" id="quiz">
        <Stack gap={4}>
          <h1>Question {currentQuestion + 1} of {questions.length}</h1>
          <p>Score: {score}</p>
          <p>{questions[currentQuestion].question}</p>
          <Stack gap={2}>
            <Button variant="primary" onClick={() => handleAnswer(questions[currentQuestion].answers[0])}>
              {questions[currentQuestion].answers[0]}
            </Button>
            <Button variant="primary" onClick={() => handleAnswer(questions[currentQuestion].answers[1])}>
              {questions[currentQuestion].answers[1]}
            </Button>
            <Button variant="primary" onClick={() => handleAnswer(questions[currentQuestion].answers[2])}>
              {questions[currentQuestion].answers[2]}
            </Button>
            <Button variant="primary" onClick={() => handleAnswer(questions[currentQuestion].answers[3])}>
              {questions[currentQuestion].answers[3]}
            </Button>
          </Stack>
          {selectedAnswer && (
            <p>{selectedAnswer === questions[currentQuestion].correctAnswer ? 'Correct' : 'Wrong'}</p>
          )}
          {currentQuestion < questions.length - 1 && (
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
