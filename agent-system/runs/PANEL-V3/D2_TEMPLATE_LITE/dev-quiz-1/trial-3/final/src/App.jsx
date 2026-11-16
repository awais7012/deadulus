import React, { useState } from 'react';
import { Container, Section, Stack, Button, Badge } from '@/components/ui';
import { questions } from './data';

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
    setSelectedAnswer(null);
    setShowResult(false);
  };

  return (
    <Container width="lg">
      <Section size="normal" id="quiz">
        <Stack gap={4}>
          <div>
            <h1>Question {currentQuestion + 1} of {questions.length}</h1>
            <Badge variant="neutral">Score: {score}</Badge>
          </div>
          {showResult ? (
            <div>
              <h2>Quiz Completed!</h2>
              <p>Your final score is {score} out of {questions.length}</p>
              <Button variant="primary" onClick={handleRestart}>
                Restart
              </Button>
            </div>
          ) : (
            <>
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
            </>
          )}
        </Stack>
      </Section>
    </Container>
  );
};

export default App;
