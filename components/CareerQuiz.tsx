"use client";

import Link from "next/link";
import { useState } from "react";
import { QUESTIONS, Track } from "@/lib/careerQuiz";

interface Result {
  track: Track;
  reason: string;
}

// onPick is used by onboarding. Without it, the result links to the courses page.
export default function CareerQuiz({ onPick }: { onPick?: (track: Track) => void }) {
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (all: number[]) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/career-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: all }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
    } catch {
      setError("The quiz is busy right now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const choose = (option: number) => {
    const all = [...answers, option];
    setAnswers(all);
    if (all.length === QUESTIONS.length) submit(all);
  };

  const restart = () => {
    setAnswers([]);
    setResult(null);
    setError("");
  };

  const button = "px-5 py-3 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700";

  if (busy) return <p className="text-center text-slate-600">The AI is reading your answers...</p>;

  if (result) {
    return (
      <div className="text-center space-y-4">
        <p className="text-slate-500">We think you will enjoy</p>
        <h2 className="text-2xl font-bold text-slate-900">{result.track}</h2>
        <p className="text-slate-700">{result.reason}</p>
        {onPick ? (
          <button className={button} onClick={() => onPick(result.track)}>Choose this path</button>
        ) : (
          <Link href="/register" className={`inline-block ${button}`}>Start learning free</Link>
        )}
        <button onClick={restart} className="block mx-auto text-sm text-indigo-600 underline">Take the quiz again</button>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center space-y-4">
        <p className="text-slate-700">{error}</p>
        <button className={button} onClick={() => submit(answers)}>Try again</button>
      </div>
    );
  }

  const current = QUESTIONS[answers.length];

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500">Question {answers.length + 1} of {QUESTIONS.length}</p>
      <h2 className="text-xl font-bold text-slate-900">{current.question}</h2>
      {current.options.map((option, i) => (
        <button
          key={option}
          onClick={() => choose(i)}
          className="w-full text-left px-4 py-3 border border-slate-300 rounded-lg text-slate-800 hover:border-indigo-600 hover:bg-indigo-50"
        >
          {option}
        </button>
      ))}
    </div>
  );
}
