import Link from "next/link";
import CareerQuiz from "@/components/CareerQuiz";

export default function CareerQuizPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="max-w-lg mx-auto space-y-6">
        <Link href="/" className="text-sm text-indigo-600">Back to home</Link>
        <h1 className="text-3xl font-bold text-slate-900">Find your tech path</h1>
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <CareerQuiz />
        </div>
      </div>
    </main>
  );
}
