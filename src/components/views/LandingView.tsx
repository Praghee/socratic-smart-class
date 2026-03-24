import React, { useState, useEffect } from "react";
import { useAppContext } from "@/context/AppContext";
import { BookOpen, GraduationCap, Video, Download, Sparkles, FileUp, Paperclip, X, LogOut, History, User, Trash2, Clock, ChevronRight, FileText } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { DinoGame } from "./DinoGame";
import { generateShortNotesPDF } from "@/lib/pdf";
import { saveLearningToCloud, getLearningHistory, deleteLearning, StoredLearning } from "@/lib/storage";

export function LandingView() {
  const { setAppStage, setLessonAssets, setAssessmentData, setAssessmentScore, user, login, logout, userLearnings, setUserLearnings, setCurrentScene, setPlayerStatus, setChatHistory, resetSession } = useAppContext();
  const [topic, setTopic] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("Researching topic...");
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  // Load history when pane opens
  useEffect(() => {
    if (isHistoryOpen && user) {
      loadHistory();
    }
  }, [isHistoryOpen, user]);

  const loadHistory = async () => {
    if (!user) return;
    try {
      const history = await getLearningHistory(user.uid);
      setUserLearnings(history);
    } catch (err) {
      console.error("Failed to load history", err);
    }
  };

  const handleDeleteHistory = async (path: string, id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDeleting(id);
    try {
      await deleteLearning(path);
      setUserLearnings(prev => prev.filter(l => l.id !== id));
    } catch (err) {
      console.error("Failed to delete", err);
    } finally {
      setIsDeleting(null);
    }
  };

  const handleSelectHistory = (learning: StoredLearning) => {
    resetSession();
    setLessonAssets({
      rag_context: learning.rag_content,
      bulleted_notes: learning.bulleted_notes,
      script_segments: learning.script_segments,
      image_urls: learning.image_urls,
      mind_map_url: learning.mind_map_url,
      audio_urls: learning.audio_urls,
      checkpoint_questions: learning.checkpoint_questions,
      pdf_url: learning.pdf_url,
      notes_pdf_url: learning.notes_pdf_url
    });
    setAppStage("learning");
  };

  const handleViewQuizHistory = (learning: StoredLearning, e: React.MouseEvent) => {
    e.stopPropagation();
    resetSession();
    setLessonAssets({
      rag_context: learning.rag_content,
      bulleted_notes: learning.bulleted_notes,
      script_segments: learning.script_segments,
      image_urls: learning.image_urls,
      mind_map_url: learning.mind_map_url,
      audio_urls: learning.audio_urls,
      checkpoint_questions: learning.checkpoint_questions,
      pdf_url: learning.pdf_url,
      notes_pdf_url: learning.notes_pdf_url
    });
    setAppStage("assessment"); // Go straight to quiz
  };

  const handleDownloadHistoricalPDF = async (learning: StoredLearning, e: React.MouseEvent) => {
    e.stopPropagation();

    // Prioritize downloading the physical archived Notes PDF if it exists
    if (learning.notes_pdf_url) {
      window.open(learning.notes_pdf_url, "_blank");
      return;
    }

    // Fallback: Dynamically reconstruct PDF for old legacy lessons
    try {
      await generateShortNotesPDF(learning.topic, learning.bulleted_notes, learning.mind_map_url, true);
    } catch (err) {
      console.error("Failed to generate PDF natively", err);
    }
  };

  const toBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.onerror = (error) => reject(error);
    });

  const handleStart = async (e?: React.SyntheticEvent) => {
    if (e) e.preventDefault();
    if (!topic.trim() || isLoading) return;

    setIsLoading(true);
    setAppStage("loading");

    resetSession();

    const difficulty = "High School (Grade 5-10)";
    let pdfData = null;

    try {
      if (selectedFile) {
        setLoadingText("Processing Document...");
        pdfData = {
          base64: await toBase64(selectedFile),
          mime: selectedFile.type
        };
      }

      // Step 1: Research Agent
      setLoadingText("Researching Topic...");
      const res1 = await fetch("/api/agent1-research", {
        method: "POST",
        body: JSON.stringify({
          topic,
          difficulty,
          pdfBase64: pdfData?.base64,
          pdfMime: pdfData?.mime
        })
      });
      const data1 = await res1.json();

      // Step 2: Visual Agent
      setLoadingText("Directing Visual Scenes...");
      const res2 = await fetch("/api/agent2-visuals", {
        method: "POST", body: JSON.stringify({ topic, rag_context: data1.rag_context, difficulty })
      });
      const data2 = await res2.json();

      if (!res1.ok || !res2.ok || data1.error || data2.error) {
        throw new Error(data2.error || data1.error || "Failed to generate lesson content from AI agents.");
      }

      setLoadingText("Preparing your Socratic Tutor...");

      const newAssets = {
        rag_context: data1.rag_context,
        bulleted_notes: data1.bulleted_notes,
        script_segments: data2.script_segments,
        checkpoint_questions: data2.checkpoint_questions || [],
        image_urls: data2.image_urls,
        mind_map_url: data2.mind_map_url,
        audio_urls: data2.audio_urls
      };

      setLessonAssets(newAssets);

      setLoadingText("Saving to My Learnings...");

      // Silently generate the Academic Notes PDF for archival
      let notesPdfBase64 = null;
      try {
        notesPdfBase64 = await generateShortNotesPDF(topic, newAssets.bulleted_notes, newAssets.mind_map_url, false);
      } catch (e) {
        console.error("Silent PDF Generation Error", e);
      }

      // Auto-save to cloud if logged in
      if (user) {
        await saveLearningToCloud(user.uid, topic, newAssets, pdfData?.base64, notesPdfBase64 || undefined);
      }

      setAppStage("learning");
    } catch (err) {
      console.error(err);
      setIsLoading(false);
      // Don't go back to landing if we were successfully learning
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSelectedFile(file);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 overflow-hidden">
      {/* Fixed Profile Header (Top Right of Screen - ONLY when logged in) */}
      {user && (
        <div className="fixed top-6 right-6 md:top-8 md:right-8 z-50">
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-3 bg-slate-900/80 p-2 pl-4 rounded-full border border-slate-700/50 backdrop-blur-xl shadow-2xl transition-all"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-200 font-outfit">{user.displayName || "Learner"}</span>
              <img src={user.photoURL || "/avatar.png"} alt="Profile" referrerPolicy="no-referrer" className="w-8 h-8 rounded-full border border-slate-700 object-cover" />
            </div>
            <div className="w-px h-4 bg-slate-700 mx-1" />
            <button onClick={logout} className="p-1.5 text-slate-500 hover:text-red-400 transition-colors" title="Logout">
              <LogOut className="w-4 h-4" />
            </button>
          </motion.div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {!isLoading ? (
          <motion.div
            key="content"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-4xl text-center relative px-4"
          >
            {/* Logo and Title */}
            <motion.div layout className="mb-8">
              <img src="/avatar.png" alt="Socratic Smart Class Logo" className="w-24 h-24 md:w-32 md:h-32 mx-auto mb-6 rounded-full object-cover shadow-2xl border-2 border-slate-700 ring-4 ring-blue-500/10" />
              <h1 className="text-4xl md:text-6xl font-semibold mb-4 tracking-tight bg-clip-text text-transparent bg-gradient-to-b from-white to-slate-400 font-outfit">
                Socratic Smart Class
              </h1>
              <p className="text-lg md:text-xl text-slate-400 font-semibold font-outfit">Your personalized AI driven audio visual socratic learning.</p>
            </motion.div>

            <AnimatePresence mode="wait">
              {!user ? (
                /* Unauthenticated View: Large Centered Login Button */
                <motion.div
                  key="login-view"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.1 }}
                  className="flex flex-col items-center justify-center py-12"
                >
                  <button
                    onClick={login}
                    className="group relative flex items-center gap-4 px-10 py-5 rounded-2xl bg-white hover:bg-slate-50 text-slate-900 text-xl font-black transition-all shadow-[0_20px_50px_rgba(255,255,255,0.1)] hover:shadow-[0_20px_50px_rgba(255,255,255,0.2)] border border-white hover:-translate-y-1 active:scale-95"
                  >
                    <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-8 h-8" />
                    Sign in with Google
                    <div className="absolute inset-x-0 -bottom-1 h-1 bg-blue-500 rounded-full scale-x-0 group-hover:scale-x-75 transition-transform origin-center" />
                  </button>
                </motion.div>
              ) : (
                /* Authenticated View: Learning Intake & Dashboard */
                <motion.div
                  key="dashboard-view"
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="w-full max-w-2xl mx-auto"
                >
                  {/* Learning Intake Form */}
                  <div className="mt-12 space-y-8">
                    <p className="text-2xl text-slate-300 font-semibold font-outfit tracking-tight">What would you like to learn today?</p>

                    <form onSubmit={handleStart} className="flex flex-col gap-4">
                      <div className="relative group">
                        <input
                          type="text"
                          value={topic}
                          onChange={(e) => setTopic(e.target.value)}
                          placeholder="e.g. Explain Photosynthesis process..."
                          className="w-full px-8 py-5 rounded-2xl bg-slate-900/50 border-2 border-slate-800 focus:border-blue-500/50 outline-none text-xl transition-all placeholder:text-slate-600 shadow-inner pr-24"
                        />
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                          <input
                            type="file"
                            id="pdf-upload"
                            accept=".pdf"
                            onChange={handleFileChange}
                            className="hidden"
                          />
                          <label
                            htmlFor="pdf-upload"
                            className="p-2.5 rounded-xl hover:bg-slate-700/50 transition cursor-pointer text-slate-400 hover:text-blue-400"
                            title="Attach PDF Source"
                          >
                            <Paperclip className="w-6 h-6" />
                          </label>
                          {selectedFile && (
                            <button
                              type="button"
                              onClick={() => setSelectedFile(null)}
                              className="p-1 rounded-full bg-red-500/20 text-red-400 hover:bg-red-500/40 transition"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-4 justify-center">
                        <button
                          type="submit"
                          disabled={!topic.trim()}
                          className="px-10 py-5 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 font-semibold text-xl transition-all shadow-xl shadow-blue-500/20 border border-blue-400/30 flex items-center justify-center gap-3 active:scale-95 font-outfit"
                        >
                          <Sparkles className="w-6 h-6" />
                          Start Learning
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsHistoryOpen(true)}
                          className="px-8 py-5 rounded-2xl bg-slate-900/50 hover:bg-slate-800 border border-slate-700/50 text-slate-300 hover:text-white transition-all font-semibold text-lg flex items-center justify-center gap-3 shadow-xl font-outfit"
                        >
                          <History className="w-6 h-6 text-blue-500" />
                          My Learnings
                        </button>
                      </div>
                    </form>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ) : (
          <motion.div
            key="loading"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="flex flex-col items-center justify-center p-8 md:p-10 bg-slate-900 rounded-3xl border border-slate-800 shadow-2xl w-[90vw] md:w-[50vw] max-w-[1200px] min-h-[60vh] md:min-h-[500px]"
          >
            <div className="h-12 flex items-center justify-center">
              <h2 className="text-2xl md:text-3xl font-bold text-white animate-pulse whitespace-nowrap">{loadingText}</h2>
            </div>
            <p className="text-sm md:text-base text-slate-400 text-center mb-8">Play while you wait!</p>

            <div className="w-full h-[35vh] min-h-[200px]">
              <DinoGame />
            </div>

            <div className="mt-8 flex items-center gap-3 text-slate-500">
              <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm">Processing...</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* History Side Pane */}
      <AnimatePresence>
        {isHistoryOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 0.5 }} exit={{ opacity: 0 }}
              onClick={() => setIsHistoryOpen(false)}
              className="fixed inset-0 bg-black z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 h-screen w-full md:w-[420px] bg-slate-900/90 backdrop-blur-xl border-l border-white/5 z-50 p-6 flex flex-col shadow-[0_0_50px_rgba(0,0,0,0.5)]"
            >
              <div className="flex justify-between items-center mb-10 pb-4 border-b border-white/5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                    <History className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-white leading-tight font-outfit">My Library</h2>
                    <p className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold">Archive</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsHistoryOpen(false)}
                  className="p-2 hover:bg-white/5 rounded-xl transition-all duration-300 text-slate-400 hover:text-white border border-transparent hover:border-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-2 scrollbar-thin scrollbar-thumb-slate-700/50 scrollbar-track-transparent">
                {userLearnings.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-6">
                    <div className="w-20 h-20 rounded-3xl bg-slate-800/50 flex items-center justify-center border border-white/5">
                      <BookOpen className="w-10 h-10 text-slate-600" />
                    </div>
                    <div className="text-center">
                      <p className="text-slate-300 font-medium mb-1">Your library is empty</p>
                      <p className="text-sm opacity-50">Start your first lesson to archive it here!</p>
                    </div>
                  </div>
                ) : (
                  userLearnings.map((l) => (
                    <motion.div
                      key={l.id}
                      whileHover={{ backgroundColor: "rgba(255,255,255,0.03)" }}
                      className="p-3 border-b border-white/5 group transition-all relative overflow-hidden rounded-xl"
                    >
                      <div className="flex justify-between items-center relative z-10 transition-transform duration-300 group-hover:-translate-y-10 group-hover:opacity-0 cursor-default">
                        <div className="flex-1 min-w-0 pr-4">
                          <h3 className="font-semibold text-slate-200 truncate font-outfit text-lg tracking-tight">{l.topic}</h3>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={(e) => handleDeleteHistory(l.path, l.id, e)}
                            disabled={isDeleting === l.id}
                            className="p-2 text-slate-600 hover:text-red-400 transition-all font-bold opacity-40 group-hover:opacity-100"
                            title="Delete"
                          >
                            {isDeleting === l.id ? <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin" /> : <Trash2 className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* 4-Button Hover Menu UI */}
                      <div className="absolute inset-x-0 bottom-0 top-0 flex items-center justify-center gap-1.5 opacity-0 translate-y-full group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 px-2 z-20 bg-slate-900/95 backdrop-blur-sm">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleSelectHistory(l); }}
                           className="flex-1 py-2 bg-blue-600 hover:bg-blue-500 text-[10px] md:text-xs text-white font-semibold rounded-lg shadow-lg truncate px-1 font-outfit"
                          title="Start New Lesson"
                        >
                          Start Module
                        </button>
                        <button
                          onClick={(e) => handleViewQuizHistory(l, e)}
                          className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 text-[10px] md:text-xs text-white font-bold rounded-lg shadow-lg border border-slate-700 truncate px-1 font-outfit"
                          title="View Quiz"
                        >
                          Quiz
                        </button>
                        <button
                          onClick={(e) => handleDownloadHistoricalPDF(l, e)}
                          className="flex-1 py-2 bg-slate-800 hover:bg-slate-700 text-[10px] md:text-xs text-white font-bold rounded-lg shadow-lg border border-slate-700 truncate px-1 font-outfit"
                          title="Download Short Notes PDF"
                        >
                          Notes
                        </button>
                        {l.pdf_url && (
                          <a
                            href={l.pdf_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="p-2 bg-slate-800 hover:bg-slate-700 text-blue-400 hover:text-blue-300 rounded-lg shadow-lg border border-slate-700 flex items-center justify-center shrink-0"
                            title="Original Source PDF"
                          >
                            <Paperclip className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          onClick={(e) => handleDeleteHistory(l.path, l.id, e)}
                          disabled={isDeleting === l.id}
                          className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-all rounded-lg shrink-0"
                          title="Delete"
                        >
                          {isDeleting === l.id ? <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin" /> : <Trash2 className="w-4 h-4" />}
                        </button>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
