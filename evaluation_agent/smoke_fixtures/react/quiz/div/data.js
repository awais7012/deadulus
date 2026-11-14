export const questions = Array.from({ length: 8 }, (_, i) => ({
  id: `q${i + 1}`,
  text: `Sample question ${i + 1}. Which answer is correct?`,
  options: ['First option', 'Second option', 'Third option', 'Fourth option'],
  correct: 0,
}))
