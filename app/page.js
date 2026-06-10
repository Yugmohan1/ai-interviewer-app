"use client";

import { useState } from "react";

const GEMINI_MODEL = "gemini-2.0-flash";

async function callGemini(prompt) {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error(
      "Gemini API key missing. Add NEXT_PUBLIC_GEMINI_API_KEY to your .env.local file."
    );
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.7,
        },
      }),
    }
  );

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(
      errorBody?.error?.message || `Gemini API error (${response.status})`
    );
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    throw new Error("No response received from Gemini.");
  }

  return JSON.parse(text);
}

function ScoreRing({ score }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const progress = (score / 10) * circumference;
  const color =
    score >= 8
      ? "#34d399"
      : score >= 6
        ? "#fbbf24"
        : score >= 4
          ? "#fb923c"
          : "#f87171";

  return (
    <div className="relative flex h-36 w-36 items-center justify-center">
      <svg className="-rotate-90" width="136" height="136" viewBox="0 0 136 136">
        <circle
          cx="68"
          cy="68"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="10"
        />
        <circle
          cx="68"
          cy="68"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - progress}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-4xl font-bold text-white">{score}</span>
        <span className="text-xs font-medium uppercase tracking-wider text-zinc-500">
          / 10
        </span>
      </div>
    </div>
  );
}

export default function Home() {
  const [jobRole, setJobRole] = useState("");
  const [phase, setPhase] = useState("setup");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const resetToSetup = () => {
    setPhase("setup");
    setQuestion("");
    setAnswer("");
    setResult(null);
    setError("");
  };

  const startInterview = async () => {
    if (!jobRole.trim()) {
      setError("Please enter a job role to continue.");
      return;
    }

    setError("");
    setLoading(true);
    setResult(null);
    setAnswer("");

    try {
      const data = await callGemini(
        `You are an expert technical interviewer. Generate exactly ONE realistic, role-specific interview question for a "${jobRole.trim()}" position. The question should test practical knowledge and problem-solving. Return JSON only: {"question": "your question here"}`
      );

      if (!data.question) {
        throw new Error("Invalid question format from AI.");
      }

      setQuestion(data.question);
      setPhase("interview");
    } catch (err) {
      setError(err.message || "Failed to generate question.");
    } finally {
      setLoading(false);
    }
  };

  const submitAnswer = async () => {
    if (!answer.trim()) {
      setError("Please write your answer before submitting.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const data = await callGemini(
        `You are a senior interviewer evaluating a candidate for "${jobRole.trim()}".

Interview Question: ${question}

Candidate's Answer: ${answer.trim()}

Evaluate the answer fairly. Return JSON only with this exact structure:
{
  "score": <number from 1 to 10>,
  "summary": "<2-3 sentence overall assessment>",
  "strengths": ["<strength 1>", "<strength 2>"],
  "improvements": ["<specific improvement 1>", "<specific improvement 2>", "<specific improvement 3>"],
  "idealAnswer": "<brief outline of what a strong answer would include>"
}`
      );

      if (typeof data.score !== "number") {
        throw new Error("Invalid evaluation format from AI.");
      }

      setResult(data);
      setPhase("result");
    } catch (err) {
      setError(err.message || "Failed to evaluate answer.");
    } finally {
      setLoading(false);
    }
  };

  const nextQuestion = async () => {
    setResult(null);
    setAnswer("");
    setError("");
    setLoading(true);

    try {
      const data = await callGemini(
        `You are an expert technical interviewer. Generate exactly ONE new, different interview question for a "${jobRole.trim()}" position. Do not repeat this previous question: "${question}". Return JSON only: {"question": "your question here"}`
      );

      if (!data.question) {
        throw new Error("Invalid question format from AI.");
      }

      setQuestion(data.question);
      setPhase("interview");
    } catch (err) {
      setError(err.message || "Failed to generate next question.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-full overflow-hidden bg-[#07070d] text-zinc-100">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 top-0 h-[28rem] w-[28rem] rounded-full bg-violet-600/20 blur-[120px]" />
        <div className="absolute -right-24 top-1/3 h-[24rem] w-[24rem] rounded-full bg-cyan-500/15 blur-[100px]" />
        <div className="absolute bottom-0 left-1/2 h-[20rem] w-[36rem] -translate-x-1/2 rounded-full bg-indigo-600/10 blur-[100px]" />
      </div>

      <div className="relative mx-auto flex min-h-full max-w-3xl flex-col px-4 py-10 sm:px-6 sm:py-14">
        <header className="mb-10 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            AI Mock Interview
          </div>
          <h1 className="bg-gradient-to-br from-white via-zinc-200 to-zinc-400 bg-clip-text text-4xl font-bold tracking-tight text-transparent sm:text-5xl">
            Practice Like a Pro
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-zinc-400">
            Enter your target role, answer real interview questions, and get
            instant AI-powered scoring with actionable feedback.
          </p>
        </header>

        {error && (
          <div className="mb-6 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {phase === "setup" && (
          <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8">
            <label
              htmlFor="jobRole"
              className="mb-2 block text-sm font-medium text-zinc-300"
            >
              Job Role
            </label>
            <input
              id="jobRole"
              type="text"
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !loading && startInterview()}
              placeholder="e.g. React Developer, Data Scientist, Product Manager"
              className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3.5 text-white placeholder:text-zinc-600 outline-none transition focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/20"
            />

            <div className="mt-6 flex flex-wrap gap-2">
              {["React Developer", "Node.js Engineer", "ML Engineer", "DevOps"].map(
                (role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setJobRole(role)}
                    className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-zinc-400 transition hover:border-violet-500/40 hover:bg-violet-500/10 hover:text-violet-200"
                  >
                    {role}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={startInterview}
              disabled={loading}
              className="mt-8 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-4 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:from-violet-500 hover:to-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Spinner />
                  Generating Question...
                </>
              ) : (
                <>
                  <MicIcon />
                  Start Interview
                </>
              )}
            </button>
          </section>
        )}

        {phase === "interview" && (
          <section className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl sm:p-8">
              <div className="mb-4 flex items-center justify-between gap-4">
                <span className="rounded-full bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-300">
                  {jobRole}
                </span>
                <span className="text-xs text-zinc-500">Question</span>
              </div>
              <p className="text-lg leading-relaxed text-zinc-100 sm:text-xl">
                {question}
              </p>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl sm:p-8">
              <label
                htmlFor="answer"
                className="mb-2 block text-sm font-medium text-zinc-300"
              >
                Your Answer
              </label>
              <textarea
                id="answer"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                rows={8}
                placeholder="Write a clear, structured answer. Include examples where relevant..."
                className="w-full resize-none rounded-2xl border border-white/10 bg-black/30 px-4 py-3.5 text-white placeholder:text-zinc-600 outline-none transition focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20"
              />

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={submitAnswer}
                  disabled={loading}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-600 to-violet-600 px-6 py-4 text-sm font-semibold text-white shadow-lg shadow-cyan-900/30 transition hover:from-cyan-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Spinner />
                      Evaluating...
                    </>
                  ) : (
                    <>
                      <CheckIcon />
                      Submit Answer
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={resetToSetup}
                  disabled={loading}
                  className="rounded-2xl border border-white/10 px-6 py-4 text-sm font-medium text-zinc-400 transition hover:border-white/20 hover:bg-white/5 hover:text-zinc-200 disabled:opacity-60"
                >
                  Change Role
                </button>
              </div>
            </div>
          </section>
        )}

        {phase === "result" && result && (
          <section className="space-y-6">
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-xl sm:p-8">
              <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
                <ScoreRing score={result.score} />
                <div className="flex-1 text-center sm:text-left">
                  <h2 className="text-2xl font-bold text-white">Your Score</h2>
                  <p className="mt-3 leading-relaxed text-zinc-400">
                    {result.summary}
                  </p>
                </div>
              </div>
            </div>

            {result.strengths?.length > 0 && (
              <div className="rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-6 sm:p-8">
                <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-emerald-400">
                  <StarIcon />
                  What You Did Well
                </h3>
                <ul className="space-y-2">
                  {result.strengths.map((item, i) => (
                    <li
                      key={i}
                      className="flex gap-3 text-sm leading-relaxed text-zinc-300"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.improvements?.length > 0 && (
              <div className="rounded-3xl border border-amber-500/20 bg-amber-500/5 p-6 sm:p-8">
                <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-amber-400">
                  <BulbIcon />
                  How to Improve
                </h3>
                <ul className="space-y-2">
                  {result.improvements.map((item, i) => (
                    <li
                      key={i}
                      className="flex gap-3 text-sm leading-relaxed text-zinc-300"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-400">
                        {i + 1}
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.idealAnswer && (
              <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 sm:p-8">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-violet-300">
                  Strong Answer Outline
                </h3>
                <p className="text-sm leading-relaxed text-zinc-400">
                  {result.idealAnswer}
                </p>
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={nextQuestion}
                disabled={loading}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-4 text-sm font-semibold text-white transition hover:from-violet-500 hover:to-indigo-500 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Spinner />
                    Loading...
                  </>
                ) : (
                  "Next Question"
                )}
              </button>
              <button
                type="button"
                onClick={resetToSetup}
                disabled={loading}
                className="rounded-2xl border border-white/10 px-6 py-4 text-sm font-medium text-zinc-400 transition hover:border-white/20 hover:bg-white/5 hover:text-zinc-200"
              >
                New Interview
              </button>
            </div>
          </section>
        )}

        <footer className="mt-auto pt-10 text-center text-xs text-zinc-600">
          Powered by Google Gemini
        </footer>
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

function BulbIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M9 18h6" />
      <path d="M10 22h4" />
      <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
    </svg>
  );
}
