import React, { useState, useEffect } from "react";
import { useAppContext } from "@/context/AppContext";
import { motion } from "framer-motion";
import { CheckCircle2, Circle, Loader2, CheckSquare, Square, Home } from "lucide-react";

export function AssessmentView() {
  const { lessonAssets, setAppStage, setAssessmentData, setAssessmentScore, setCurrentScene, setPlayerStatus, setChatHistory } = useAppContext();
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let isActive = true;

    const fetchQuiz = async () => {
      setIsLoading(true);
      setQuestions([]);
      setAnswers({});
      try {
        const res = await fetch("/api/agent4-assessment", {
          method: "POST",
          body: JSON.stringify({ rag_context: lessonAssets?.rag_context })
        });
        const data = await res.json();

        if (isActive && data.questions) {
          setQuestions(data.questions);
        }
      } catch (err) {
        if (isActive) console.error(err);
      } finally {
        if (isActive) setIsLoading(false);
      }
    };

    if (lessonAssets) {
      fetchQuiz();
    } else {
      setIsLoading(false);
    }

    return () => {
      isActive = false;
    };
  }, [lessonAssets]);

  const handleSelect = (qId: string, option: string) => {
    setAnswers(prev => ({ ...prev, [qId]: option }));
  };

  const handleMultipleSelect = (qId: string, option: string) => {
    setAnswers(prev => {
      const current = prev[qId] || [];
      if (current.includes(option)) {
        return { ...prev, [qId]: current.filter((o: string) => o !== option) };
      } else {
        return { ...prev, [qId]: [...current, option] };
      }
    });
  };

  const handleTextChange = (qId: string, text: string) => {
    setAnswers(prev => ({ ...prev, [qId]: text }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/agent4-assessment", {
        method: "POST",
        body: JSON.stringify({
          rag_context: lessonAssets?.rag_context,
          questions,
          answers
        })
      });
      const data = await res.json();
      setAssessmentScore(data.score_percentage);
      setAssessmentData(data);
      setAppStage("results");
    } catch (err) {
      console.error(err);
      setIsSubmitting(false);
    }
  };

  const handleExit = () => {
    setAssessmentData(null);
    setAssessmentScore(null);
    setCurrentScene(1);
    setPlayerStatus("playing");
    setChatHistory([]);
    setAppStage("landing");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen w-full bg-slate-950 text-slate-50 p-6 flex flex-col items-center justify-center relative">
        {/* Global Exit Button */}
        <button
          onClick={handleExit}
          className="fixed top-6 left-6 z-50 p-3 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-white rounded-full border border-slate-700/50 backdrop-blur-xl transition-all shadow-2xl hover:scale-105 active:scale-95 group"
          title="Exit to Dashboard"
        >
          <Home className="w-5 h-5 group-hover:-translate-y-0.5 transition-transform" />
        </button>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center p-10 bg-slate-900 rounded-3xl border border-slate-800 shadow-2xl max-w-md w-full"
        >
          <div className="w-16 h-16 rounded-full bg-blue-500/20 flex items-center justify-center mb-6 border border-blue-500/30">
            <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-3 text-center animate-pulse">Generating New Quiz...</h2>
          <p className="text-slate-400 text-center text-sm leading-relaxed">
            Your Tutor is analyzing your lesson material to prepare a fresh assessment.
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-50 p-6 flex flex-col items-center overflow-y-auto relative scrollbar-thin scrollbar-thumb-slate-700/50 scrollbar-track-transparent">
      {/* Global Exit Button */}
      <button
        onClick={handleExit}
        className="fixed top-6 left-6 z-50 p-3 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-white rounded-full border border-slate-700/50 backdrop-blur-xl transition-all shadow-2xl hover:scale-105 active:scale-95 group"
        title="Exit to Dashboard"
      >
        <Home className="w-5 h-5 group-hover:-translate-y-0.5 transition-transform" />
      </button>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-4xl py-12"
      >
        <h1 className="text-4xl font-semibold mb-12 text-center tracking-tight font-outfit">Module Assessment</h1>

        <form onSubmit={handleSubmit} className="space-y-12">
          {questions.map((q, idx) => (
            <div key={q.id} className="bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-lg">
              <div className="mb-2">
                <span className="text-[10px] uppercase tracking-wider font-bold text-blue-500/70">{q.type.replace("-", " ")}</span>
              </div>
              <div className="flex items-start gap-4 mb-8">
                <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white shrink-0 font-semibold font-outfit">
                  {idx + 1}
                </div>
                <p className="text-xl md:text-2xl font-semibold text-slate-100 leading-snug font-outfit tracking-tight">
                  {q.text}
                </p>
              </div>

              {q.type === "short-answer" ? (
                <textarea
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-4 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                  rows={4}
                  placeholder="Type your answer here..."
                  value={answers[q.id] || ""}
                  onChange={(e) => handleTextChange(q.id, e.target.value)}
                />
              ) : q.type === "fill-in-the-blanks" ? (
                <input
                  type="text"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-4 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                  placeholder="Complete the blank..."
                  value={answers[q.id] || ""}
                  onChange={(e) => handleTextChange(q.id, e.target.value)}
                />
              ) : q.type === "multiple-choice" ? (
                <div className="space-y-3">
                  {q.options.map((opt: string) => (
                    <div
                      key={opt}
                      onClick={() => handleMultipleSelect(q.id, opt)}
                      className={`flex items-center gap-4 p-4 rounded-xl cursor-pointer transition-all border ${answers[q.id]?.includes(opt) ? "bg-blue-600/20 border-blue-500" : "bg-slate-800 border-slate-700 hover:border-slate-500"}`}
                    >
                      {answers[q.id]?.includes(opt) ? <CheckSquare className="w-6 h-6 text-blue-500 shrink-0" /> : <Square className="w-6 h-6 text-slate-500 shrink-0" />}
                      <span className="text-lg">{opt}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {q.options.map((opt: string) => (
                    <div
                      key={opt}
                      onClick={() => handleSelect(q.id, opt)}
                      className={`flex items-center gap-4 p-4 rounded-xl cursor-pointer transition-all border ${answers[q.id] === opt ? "bg-blue-600/20 border-blue-500" : "bg-slate-800 border-slate-700 hover:border-slate-500"}`}
                    >
                      {answers[q.id] === opt ? <CheckCircle2 className="w-6 h-6 text-blue-500 shrink-0" /> : <Circle className="w-6 h-6 text-slate-500 shrink-0" />}
                      <span className="text-lg">{opt}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}

          <div className="flex justify-center pt-8 border-t border-slate-800">
            <button
              type="submit"
              disabled={isSubmitting || Object.keys(answers).length < questions.length}
              className="px-8 py-4 bg-blue-600 hover:bg-blue-500 rounded-full text-lg font-medium transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-3"
            >
              {isSubmitting && <Loader2 className="w-5 h-5 animate-spin" />}
              Submit Assessment
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
