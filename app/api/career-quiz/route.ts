import OpenAI from "openai";
import { QUESTIONS, TRACKS } from "@/lib/careerQuiz";

export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const { answers } = await req.json();

    // Only accept option numbers, so visitors cannot send their own text to the AI
    if (
      !Array.isArray(answers) ||
      answers.length !== QUESTIONS.length ||
      !answers.every((a, i) => Number.isInteger(a) && QUESTIONS[i].options[a] !== undefined)
    ) {
      return Response.json({ error: "Please answer every question." }, { status: 400 });
    }

    const summary = QUESTIONS.map((q, i) => `${q.question} ${q.options[answers[i]]}`).join("\n");

    const client = new OpenAI({
      baseURL: "https://www.freeai.com/api/v1",
      apiKey: process.env.FREEAI_API_KEY,
      timeout: 90_000,
      maxRetries: 0,
    });

    const reply = await client.chat.completions.create({
      model: process.env.FREEAI_MODEL || "auto/coding:free",
      max_tokens: 2000,
      messages: [
        {
          role: "system",
          content: `You are a career guide for tech beginners. Pick exactly one of: ${TRACKS.join(", ")}. Reply with JSON only: {"track": "", "reason": "2 or 3 short sentences in very simple English, speaking to the learner"}`,
        },
        { role: "user", content: summary },
      ],
    });

    const text = reply.choices[0]?.message?.content ?? "";
    const data = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    if (!TRACKS.includes(data.track)) throw new Error("Unknown track from AI");

    return Response.json({ track: data.track, reason: String(data.reason ?? "") });
  } catch (error) {
    console.error("Career quiz error:", error);
    return Response.json({ error: "The quiz is busy right now. Please try again." }, { status: 500 });
  }
}
