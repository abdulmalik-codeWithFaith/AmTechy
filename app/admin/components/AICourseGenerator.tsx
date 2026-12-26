"use client";

import { useEffect, useState } from "react";
import { db, auth } from "@/lib/firebase";
import { collection, doc, writeBatch, Timestamp } from "firebase/firestore";

interface DraftLesson {
  title: string;
  description: string;
  objectives: string[];
  content: string;
  codeExample: string;
  videoUrl: string;
}

interface Draft {
  title: string;
  description: string;
  category: string;
  level: string;
  lessons: DraftLesson[];
}

const STORAGE_KEY = "amtechy-course-draft";
const input =
  "w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500";

// Turns any normal YouTube link into the embed link the lesson page needs
function toEmbedUrl(url: string): string | null {
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/
  );
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

export default function AICourseGenerator({ onPublished }: { onPublished: () => void }) {
  const [topic, setTopic] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("beginner");
  const [lessonCount, setLessonCount] = useState(4);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  // Keep the draft if the page is refreshed
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setDraft(JSON.parse(saved));
    } catch {}
  }, []);

  const updateDraft = (next: Draft | null) => {
    setDraft(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {}
  };

  const updateLesson = (index: number, changes: Partial<DraftLesson>) => {
    if (!draft) return;
    updateDraft({
      ...draft,
      lessons: draft.lessons.map((l, i) => (i === index ? { ...l, ...changes } : l)),
    });
  };

  const generate = async () => {
    if (!topic.trim()) return setMessage("Type a topic first.");
    if (draft && !confirm("Replace the current draft?")) return;
    setBusy(true);
    setMessage("Writing the course. This can take up to a minute...");
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch("/api/generate-course", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ topic, category, level, lessonCount }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not generate the course.");
      updateDraft({
        ...data,
        category: category || "General",
        level,
        lessons: data.lessons.map((l: DraftLesson) => ({ ...l, videoUrl: "" })),
      });
      setMessage("Draft ready. Check it, add the videos, then publish.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    const user = auth.currentUser;
    if (!draft || !user) return;
    if (!draft.lessons.every((l) => toEmbedUrl(l.videoUrl))) {
      return setMessage("Every lesson needs a valid YouTube link.");
    }
    setBusy(true);
    try {
      const batch = writeBatch(db);
      const courseRef = doc(collection(db, "courses"));
      const now = Timestamp.now();

      batch.set(courseRef, {
        title: draft.title,
        description: draft.description,
        category: draft.category,
        level: draft.level,
        totalModules: draft.lessons.length,
        price: 0,
        rating: 5,
        studentsEnrolled: 0,
        imageUrl: "",
        status: "published",
        tutorId: user.uid,
        tutorName: user.displayName || "Instructor",
        createdAt: now,
        updatedAt: now,
      });

      draft.lessons.forEach((lesson, i) => {
        batch.set(doc(db, "courses", courseRef.id, "lessons", `lesson_${i + 1}`), {
          ...lesson,
          objectives: lesson.objectives.map((o) => o.trim()).filter(Boolean),
          videoUrl: toEmbedUrl(lesson.videoUrl),
          order: i + 1,
          createdAt: now,
          updatedAt: now,
        });
      });

      await batch.commit();
      updateDraft(null);
      setTopic("");
      setMessage("Course published.");
      onPublished();
    } catch (error) {
      console.error("Publish error:", error);
      setMessage("Could not publish the course.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-8 p-6 bg-white rounded-xl shadow-sm border border-slate-200 space-y-4">
      <h3 className="text-lg font-bold text-slate-900">Create a course with AI</h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <input className={input} placeholder="Topic, e.g. Git for beginners" value={topic} onChange={(e) => setTopic(e.target.value)} />
        <input className={input} placeholder="Category, e.g. Web Development" value={category} onChange={(e) => setCategory(e.target.value)} />
        <select className={input} value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
        <select className={input} value={lessonCount} onChange={(e) => setLessonCount(Number(e.target.value))}>
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <option key={n} value={n}>{n} {n === 1 ? "lesson" : "lessons"}</option>
          ))}
        </select>
      </div>

      <button onClick={generate} disabled={busy} className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:bg-slate-400">
        {busy ? "Please wait..." : "Generate draft"}
      </button>

      {message && <p className="text-sm text-slate-700">{message}</p>}

      {draft && (
        <div className="space-y-4 border-t border-slate-200 pt-4">
          <input className={`${input} font-bold`} value={draft.title} onChange={(e) => updateDraft({ ...draft, title: e.target.value })} />
          <textarea className={input} rows={3} value={draft.description} onChange={(e) => updateDraft({ ...draft, description: e.target.value })} />

          {draft.lessons.map((lesson, i) => (
            <div key={i} className="p-4 bg-slate-50 rounded-lg space-y-2">
              <p className="text-sm font-medium text-slate-500">Lesson {i + 1}</p>
              <input className={input} value={lesson.title} onChange={(e) => updateLesson(i, { title: e.target.value })} />
              <textarea className={input} rows={2} value={lesson.description} onChange={(e) => updateLesson(i, { description: e.target.value })} />
              <label className="block text-sm text-slate-600">Objectives (one per line)</label>
              <textarea className={input} rows={3} value={lesson.objectives.join("\n")} onChange={(e) => updateLesson(i, { objectives: e.target.value.split("\n") })} />
              <textarea className={input} rows={6} value={lesson.content} onChange={(e) => updateLesson(i, { content: e.target.value })} />
              <textarea className={`${input} font-mono text-sm`} rows={4} placeholder="Code example (optional)" value={lesson.codeExample} onChange={(e) => updateLesson(i, { codeExample: e.target.value })} />
              <input className={input} placeholder="Paste the YouTube link for this lesson" value={lesson.videoUrl} onChange={(e) => updateLesson(i, { videoUrl: e.target.value })} />
              <a className="text-sm text-indigo-600 underline" target="_blank" rel="noreferrer" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${draft.title} ${lesson.title}`)}`}>
                Search YouTube for this lesson
              </a>
            </div>
          ))}

          <div className="flex gap-3">
            <button onClick={publish} disabled={busy} className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-slate-400">Publish course</button>
            <button onClick={() => confirm("Delete this draft?") && updateDraft(null)} disabled={busy} className="px-6 py-2 bg-slate-200 text-slate-700 rounded-lg">Delete draft</button>
          </div>
        </div>
      )}
    </div>
  );
}
