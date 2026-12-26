"use client";

import { useEffect, useRef, useState } from "react";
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
const CATEGORY_KEY = "amtechy-course-category";
const LAST_DAY_KEY = "amtechy-course-last-day";
const DEFAULT_CATEGORIES = ["Web Development", "Product Design", "Data Science", "Mobile Development"];
const input =
  "w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500";

// Turns any normal YouTube link into the embed link the lesson page needs
function toEmbedUrl(url: string): string | null {
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([\w-]{11})/
  );
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

interface Props {
  onPublished: () => void;
  courses: { title: string; category: string }[];
  ready: boolean; // true once the existing courses have loaded
}

export default function AICourseGenerator({ onPublished, courses, ready }: Props) {
  const [category, setCategory] = useState("auto");
  const started = useRef(false);
  const [level, setLevel] = useState("beginner");
  const [lessonCount, setLessonCount] = useState(4);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const categories = Array.from(
    new Set([...courses.map((c) => c.category).filter(Boolean), ...DEFAULT_CATEGORIES])
  );

  // Load the saved draft. If there is none yet today, make one automatically.
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    let chosen = "auto";
    try {
      chosen = localStorage.getItem(CATEGORY_KEY) || "auto";
      setCategory(chosen);
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return setDraft(JSON.parse(saved));
      if (localStorage.getItem(LAST_DAY_KEY) === new Date().toDateString()) return;
    } catch {
      return;
    }
    generate(chosen);
  }, [ready]);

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

  const generate = async (chosen: string) => {
    if (draft && !confirm("Replace the current draft?")) return;
    // "auto" takes the category that has the fewest courses
    const count = (name: string) => courses.filter((c) => c.category === name).length;
    const picked =
      chosen === "auto" ? [...categories].sort((a, b) => count(a) - count(b))[0] : chosen;
    try {
      localStorage.setItem(LAST_DAY_KEY, new Date().toDateString());
    } catch {}
    setBusy(true);
    setMessage(`Creating a ${picked} course. This can take up to a minute...`);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch("/api/generate-course", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          category: picked,
          level,
          lessonCount,
          existingTitles: courses.map((c) => c.title),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not generate the course.");
      updateDraft({
        ...data,
        category: picked,
        level,
      });
      setMessage(
        data.lessons.every((l: DraftLesson) => l.videoUrl)
          ? "Draft ready. Check the lessons and videos, then publish."
          : "Draft ready, but some videos are missing. Paste a YouTube link for them."
      );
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
        <select
          className={input}
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            try {
              localStorage.setItem(CATEGORY_KEY, e.target.value);
            } catch {}
          }}
        >
          <option value="auto">Choose the category for me</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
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

      <button onClick={() => generate(category)} disabled={busy} className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:bg-slate-400">
        {busy ? "Please wait..." : "Make a new draft"}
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
              {toEmbedUrl(lesson.videoUrl) && (
                <iframe
                  className="w-full aspect-video rounded-lg"
                  src={toEmbedUrl(lesson.videoUrl)!}
                  title={lesson.title}
                  allowFullScreen
                />
              )}
              <input className={input} placeholder="Paste a YouTube link to change the video" value={lesson.videoUrl} onChange={(e) => updateLesson(i, { videoUrl: e.target.value })} />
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
