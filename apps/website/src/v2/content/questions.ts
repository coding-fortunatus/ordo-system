export interface Question {
  question: string;
  answer: string;
}

export const QUESTIONS: Question[] = [
  {
    question: "Does Ordo make the academic decisions?",
    answer:
      "No. Your team reviews the result of each stage before the next one starts. Anything Ordo cannot settle is listed for a person to decide.",
  },
  {
    question: "What happens to a course that does not fit?",
    answer:
      "The run lists it by name and suggests a fix, such as adding a day or opening another hall. Your team decides what to do.",
  },
  {
    question: "Can we close a hall for repairs?",
    answer: "Yes. Closed halls keep their details, and no new plan will use them.",
  },
  {
    question: "Can we load the records we already have?",
    answer:
      "Yes. Records load from CSV files and every row is checked on the way in. Where your plan includes it, Ordo can also sync from your student portal.",
  },
  {
    question: "Are seat numbers sent to students?",
    answer: "Not today. Ordo produces the seat lists and hall documents for your team to share.",
  },
];
