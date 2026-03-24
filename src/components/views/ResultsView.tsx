import React, { useRef, useState } from "react";
import { useAppContext } from "@/context/AppContext";
import { motion, AnimatePresence } from "framer-motion";
import { Download, RefreshCw, CheckCircle2, AlertCircle, X, ListCollapse, CheckCircle, XCircle, Home } from "lucide-react";
import { generateShortNotesPDF } from "@/lib/pdf";

export function ResultsView() {
  const { assessmentScore, assessmentData, lessonAssets, setAppStage, resetSession } = useAppContext();
  const pdfRef = useRef<HTMLDivElement>(null);
  const [showBreakdown, setShowBreakdown] = useState(false);

  const generatePDF = async () => {
    if (!lessonAssets) return;
    
    // Prioritize downloading the physical archived Notes PDF if it exists
    if (lessonAssets.notes_pdf_url) {
      window.open(lessonAssets.notes_pdf_url, "_blank");
      return;
    }

    // Fallback: Dynamically reconstruct PDF for fresh lessons
    try {
      await generateShortNotesPDF(
        lessonAssets.rag_context.split('\n')[0] || "Lesson Notes", 
        lessonAssets.bulleted_notes, 
        lessonAssets.mind_map_url, 
        true
      );
    } catch (err) {
      console.error("Failed to generate PDF natively", err);
    }
  };

  const handleExit = () => {
    resetSession();
    setAppStage("landing");
  };

  if (assessmentScore === null || !assessmentData) return null;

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
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-4xl py-12 flex flex-col items-center"
      >
        <h1 className="text-4xl font-semibold mb-12 text-center tracking-tight font-outfit">Assessment Report</h1>

        {/* Grade Ring */}
        <div className="relative w-48 h-48 mb-16 flex items-center justify-center">
          <svg className="w-full h-full transform -rotate-90">
            <circle cx="96" cy="96" r="88" stroke="currentColor" strokeWidth="12" fill="transparent" className="text-slate-800" />
            <motion.circle
              cx="96" cy="96" r="88" stroke="currentColor" strokeWidth="12" fill="transparent"
              strokeDasharray={552.92} // 2 * pi * 88
              initial={{ strokeDashoffset: 552.92 }}
              animate={{ strokeDashoffset: 552.92 - (552.92 * assessmentScore) / 100 }}
              transition={{ duration: 1.5, ease: "easeOut" }}
              className={assessmentScore >= 80 ? "text-green-500" : assessmentScore >= 60 ? "text-yellow-500" : "text-red-500"}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-5xl font-semibold font-outfit">{assessmentScore}%</span>
            <span className="text-slate-400 font-semibold mt-1">Score</span>
          </div>
        </div>

        {/* Feedback Cards */}
        <div className="grid md:grid-cols-2 gap-8 w-full mb-12">
          <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-lg">
            <h3 className="text-xl font-semibold mb-6 flex items-center gap-3 text-green-400">
              <CheckCircle2 className="w-6 h-6" /> What You Mastered
            </h3>
            <ul className="space-y-4">
              {assessmentData.feedback_strings?.positive?.map((str: string, i: number) => (
                <li key={i} className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-green-500 mt-2 shrink-0" />
                  <span className="text-slate-200 leading-relaxed">{str}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-lg">
            <h3 className="text-xl font-semibold mb-6 flex items-center gap-3 text-blue-400">
              <AlertCircle className="w-6 h-6" /> Concepts to Review
            </h3>
            <ul className="space-y-4">
              {assessmentData.feedback_strings?.constructive?.map((str: string, i: number) => (
                <li key={i} className="flex items-start gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0" />
                  <span className="text-slate-200 leading-relaxed">{str}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-6 mt-4 flex-wrap justify-center">
          <button onClick={() => setShowBreakdown(true)} className="group px-8 py-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-full text-lg font-medium transition-all duration-300 flex items-center justify-center gap-3 w-full sm:w-auto shadow-lg hover:shadow-xl hover:-translate-y-1 active:scale-95 text-white">
            <ListCollapse className="w-5 h-5 group-hover:scale-110 transition-transform" /> View Quiz Breakdown
          </button>
          <button onClick={generatePDF} className="group px-8 py-4 bg-blue-600 hover:bg-blue-500 rounded-full text-lg font-medium transition-all duration-300 flex items-center justify-center gap-3 shadow-lg shadow-blue-600/20 hover:shadow-blue-500/40 hover:-translate-y-1 active:scale-95 w-full sm:w-auto whitespace-nowrap text-white">
            <Download className="w-5 h-5 group-hover:-translate-y-1 transition-transform" /> Download Notes (PDF)
          </button>
        </div>
      </motion.div>

      {/* Slide-out Quiz Breakdown Pane */}
      <AnimatePresence>
        {showBreakdown && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black z-40 backdrop-blur-sm"
              onClick={() => setShowBreakdown(false)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 h-screen w-full md:w-1/2 bg-slate-900 border-l border-slate-800 z-50 p-6 md:p-10 overflow-y-auto shadow-2xl flex flex-col scrollbar-thin scrollbar-thumb-slate-700/50 scrollbar-track-transparent"
            >
              <div className="flex justify-between items-center mb-8 pb-6 border-b border-slate-800 shrink-0">
                <h2 className="text-2xl md:text-3xl font-bold flex items-center gap-3 text-white"><ListCollapse className="text-blue-500" /> Quiz Breakdown</h2>
                <button onClick={() => setShowBreakdown(false)} className="p-2 bg-slate-800 hover:bg-slate-700 rounded-full transition text-slate-400 hover:text-white">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-6 md:space-y-8 pb-20">
                {assessmentData.question_breakdown?.map((q: any, i: number) => (
                  <div key={i} className={`p-6 md:p-8 rounded-2xl border ${q.is_correct ? 'bg-green-950/20 border-green-500/20' : 'bg-red-950/20 border-red-500/20'}`}>
                    <div className="flex items-start gap-4 mb-6">
                      <div className="mt-1 shrink-0">
                        {q.is_correct ? <CheckCircle className="w-7 h-7 text-green-500" /> : <XCircle className="w-7 h-7 text-red-500" />}
                      </div>
                      <h3 className="text-lg md:text-xl font-medium text-slate-100">{q.question}</h3>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4 mb-6 pl-11">
                      <div className="bg-slate-900 p-4 rounded-xl border border-slate-800">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Your Answer</span>
                        <span className={`text-base ${q.is_correct ? 'text-green-400' : 'text-red-400'}`}>{q.user_answer}</span>
                      </div>
                      <div className="bg-slate-900 p-4 rounded-xl border border-slate-800">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Correct Answer</span>
                        <span className="text-base text-blue-400">{q.correct_answer}</span>
                      </div>
                    </div>

                    <div className="pl-11">
                      <div className="bg-slate-800/50 p-4 rounded-xl text-slate-300 text-sm md:text-base leading-relaxed">
                        <span className="font-semibold text-white mr-2">Explanation:</span>
                        {q.explanation}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Hidden PDF Content */}
      <div className="absolute left-[-9999px] top-[-9999px]">
        <div ref={pdfRef} className="bg-white text-black p-12 w-[800px]">
          <h1 className="text-4xl font-bold mb-8 pb-4 border-b-2 border-slate-200">Lesson Academic Notes</h1>
          <ul className="space-y-4 mb-12 text-xl">
            {lessonAssets?.bulleted_notes?.map((note, i) => (
              <li key={i} className="flex gap-4">
                <span className="text-blue-600 font-bold">•</span>
                <span className="leading-relaxed">{note}</span>
              </li>
            ))}
          </ul>
          <h2 className="text-3xl font-bold mb-6">Topic Mind Map</h2>
          {lessonAssets?.mind_map_url && (
            <img src={lessonAssets.mind_map_url} alt="Mind Map" className="w-full h-auto rounded-lg border border-slate-200 shadow-sm" crossOrigin="anonymous" />
          )}
        </div>
      </div>
    </div>
  );
}
