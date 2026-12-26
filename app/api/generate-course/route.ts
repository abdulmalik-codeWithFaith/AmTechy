import OpenAI from "openai";

export const maxDuration = 300;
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

// Finds an embeddable YouTube video, skipping ones already used in this course
async function findVideos(queries: string[]): Promise<string[]> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return queries.map(() => "");

  const results = await Promise.all(
    queries.map(async (q) => {
      const params = new URLSearchParams({
        part: "snippet",
        type: "video",
        videoEmbeddable: "true",
        safeSearch: "strict",
        relevanceLanguage: "en",
        videoDuration: "medium",
        maxResults: "6",
        q,
        key,
      });
      try {
        const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, {
          signal: AbortSignal.timeout(6000),
        });
        if (!res.ok) {
          console.error("YouTube search failed:", res.status, await res.text());
          return [];
        }
        const items: { id?: { videoId?: string } }[] = (await res.json()).items ?? [];
        return items.map((i) => i.id?.videoId).filter((id): id is string => Boolean(id));
      } catch (error) {
        console.error("YouTube search error:", error);
        return [];
      }
    })
  );

  const used = new Set<string>();
  return results.map((ids) => {
    const id = ids.find((v) => !used.has(v));
    if (!id) return "";
    used.add(id);
    return `https://www.youtube.com/embed/${id}`;
  });
}

export async function POST(req: Request) {
  try {
    if (!(await isAdmin(req))) {
      return Response.json({ error: "Admins only" }, { status: 403 });
    }

    const { category, level, lessonCount, existingTitles } = await req.json();
    const taken = Array.isArray(existingTitles) ? existingTitles.slice(-100).join("; ") : "";
    const count = Math.min(Math.max(Math.floor(Number(lessonCount)) || 4, 1), 6);

    const client = new OpenAI({
      baseURL: "https://www.freeai.com/api/v1",
      apiKey: process.env.FREEAI_API_KEY,
      timeout: 240_000,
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
          content: `Pick one useful topic in the category "${category || "Web Development"}" and write a ${level || "beginner"} course about it with exactly ${count} lessons.
Do not repeat any of these existing courses: ${taken || "none yet"}.
JSON shape:
{"title": "", "description": "", "lessons": [{"title": "", "description": "", "objectives": ["", "", ""], "content": "about 150 words", "codeExample": "short code, or empty if the topic needs none", "videoQuery": "YouTube search words for a tutorial on this lesson"}]}`,
        },
      ],
    });

    const text = reply.choices[0]?.message?.content ?? "";
    const data = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));

    if (!data.title || !Array.isArray(data.lessons) || data.lessons.length === 0) {
      throw new Error("Incomplete course from AI");
    }

    const lessons: Record<string, unknown>[] = data.lessons.slice(0, count);
    const videos = await findVideos(
      lessons.map((l) => String(l.videoQuery || `${data.title} ${l.title} tutorial`))
    );

    return Response.json({
      title: String(data.title),
      description: String(data.description ?? ""),
      lessons: lessons.map((l, i) => ({
        videoUrl: videos[i],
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
