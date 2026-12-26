import OpenAI from "openai";

const UNAVAILABLE =
  "Sorry, the AI Tutor is not available right now. Please try again in a moment.";

const textHeaders = {
  "Content-Type": "text/plain; charset=utf-8",
  "Cache-Control": "no-cache",
  "X-Content-Type-Options": "nosniff",
};

export async function POST(req: Request) {
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const { messages, courseTitle, lessonTitle, category } = body ?? {};

  if (!Array.isArray(messages) || messages.length === 0) {
    return Response.json({ error: "Invalid messages format" }, { status: 400 });
  }

  const apiKey = process.env.FREEAI_API_KEY;
  if (!apiKey) {
    console.error("FREEAI_API_KEY is not set");
    return new Response(UNAVAILABLE, { headers: textHeaders });
  }

  const systemPrompt = `You are a friendly and knowledgeable AI Tutor for an online learning platform.

Course: ${courseTitle || "General Course"}
Category: ${category || "General"}
Current Lesson: ${lessonTitle || "this lesson"}

Instructions:
- Be encouraging, clear, and patient.
- Explain concepts simply first, then go deeper if needed.
- Relate your answers to the current lesson and course when possible.
- If the user asks for code, give clean, correct examples with proper formatting.
- Keep responses educational and helpful (under 300 words).
- Use markdown formatting for better readability.
- If asked about topics outside the course, politely redirect to course material.
- Provide step-by-step explanations when teaching complex concepts.
- Always be concise and direct - don't repeat information.`;

  // Send only the last 10 messages, and only user/assistant roles
  const history = messages
    .slice(-10)
    .map((msg: { role: string; content: string }) => ({
      role: msg.role === "user" ? ("user" as const) : ("assistant" as const),
      content: String(msg.content ?? ""),
    }));

  try {
    const client = new OpenAI({
      baseURL: "https://www.freeai.com/api/v1",
      apiKey,
      timeout: 50_000,
      maxRetries: 1,
    });

    const stream = await client.chat.completions.create({
      model: process.env.FREEAI_MODEL || "auto/coding:free",
      max_tokens: 2000, // some free models use part of this for thinking
      stream: true,
      messages: [{ role: "system", content: systemPrompt }, ...history],
    });

    const encoder = new TextEncoder();

    const readable = new ReadableStream<Uint8Array>({
      async start(controller) {
        let sentText = false;
        try {
          for await (const chunk of stream) {
            const text = chunk.choices?.[0]?.delta?.content;
            if (text) {
              sentText = true;
              controller.enqueue(encoder.encode(text));
            }
          }
        } catch (error) {
          console.error("FreeAI stream error:", error);
        }
        if (!sentText) controller.enqueue(encoder.encode(UNAVAILABLE));
        controller.close();
      },
    });

    return new Response(readable, { headers: textHeaders });
  } catch (error) {
    console.error("FreeAI error:", error);
    return new Response(UNAVAILABLE, { headers: textHeaders });
  }
}

export const maxDuration = 60;