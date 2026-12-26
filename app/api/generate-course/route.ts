import OpenAI from "openai";

export const maxDuration = 60;

// Only a signed-in admin may use this route
async function isAdmin(req: Request): Promise<boolean> {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return false;

  const lookup = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${process.env.NEXT_PUBLIC_FIREBASE_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
    }
  );
  if (!lookup.ok) return false;
  const uid = (await lookup.json()).users?.[0]?.localId;
  if (!uid) return false;

  const userRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/databases/(default)/documents/users/${uid}`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
  if (!userRes.ok) return false;
  const fields = (await userRes.json()).fields;
  return fields?.role?.stringValue === "admin" || fields?.isAdmin?.booleanValue === true;
}

export async function POST(req: Request) {
  try {
    if (!(await isAdmin(req))) {
      return Response.json({ error: "Admins only" }, { status: 403 });
    }

    const { topic, category, level, lessonCount } = await req.json();
    if (typeof topic !== "string" || !topic.trim()) {
      return Response.json({ error: "Topic is required" }, { status: 400 });
    }
    const count = Math.min(Math.max(Math.floor(Number(lessonCount)) || 4, 1), 6);

    const client = new OpenAI({
      baseURL: "https://www.freeai.com/api/v1",
      apiKey: process.env.FREEAI_API_KEY,
      timeout: 55_000,
      maxRetries: 0,
    });

    const reply = await client.chat.completions.create({
      model: process.env.FREEAI_MODEL || "auto/coding:free",
      max_tokens: 8000,
      messages: [
        {
          role: "system",
          content:
            "You write courses for beginners in tech. Reply with JSON only, no other text. Use simple English, plain text (no Markdown) and no emojis.",
        },
        {
          role: "user",
          content: `Write a ${level || "beginner"} course about "${topic}" (category: ${category || "General"}) with exactly ${count} lessons.
JSON shape:
{"title": "", "description": "", "lessons": [{"title": "", "description": "", "objectives": ["", "", ""], "content": "about 150 words", "codeExample": "short code, or empty if the topic needs none"}]}`,
        },
      ],
    });

    const text = reply.choices[0]?.message?.content ?? "";
    const data = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));

    if (!data.title || !Array.isArray(data.lessons) || data.lessons.length === 0) {
      throw new Error("Incomplete course from AI");
    }

    return Response.json({
      title: String(data.title),
      description: String(data.description ?? ""),
      lessons: data.lessons.slice(0, count).map((l: Record<string, unknown>) => ({
        title: String(l.title ?? ""),
        description: String(l.description ?? ""),
        objectives: Array.isArray(l.objectives) ? l.objectives.map(String) : [],
        content: String(l.content ?? ""),
        codeExample: String(l.codeExample ?? ""),
      })),
    });
  } catch (error) {
    console.error("Generate course error:", error);
    return Response.json(
      { error: "Could not generate the course. Try again, or use fewer lessons." },
      { status: 500 }
    );
  }
}
