export const QUESTIONS = [
  { question: "What do you enjoy most?", options: ["Building things people can use", "Drawing and designing", "Working with numbers and finding answers"] },
  { question: "Which would you like to make?", options: ["A website", "A nice screen for a phone app", "A chart that explains sales"] },
  { question: "When something is not working, you like to", options: ["Try fixes until it works", "Ask people how it feels to use it", "Check the facts to find the cause"] },
  { question: "Which tool sounds most fun?", options: ["A code editor", "Figma (a design tool)", "Excel or a database"] },
  { question: "What matters most to you?", options: ["Making things work", "Making things beautiful and easy", "Helping people make good choices"] },
];

export const TRACKS = ["Web Development", "UI/UX Design", "Data Analytics"] as const;
export type Track = (typeof TRACKS)[number];
