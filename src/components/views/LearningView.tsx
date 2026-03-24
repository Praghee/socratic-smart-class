import React, { useEffect, useState, useRef } from "react";
import { useAppContext } from "@/context/AppContext";
import { motion, AnimatePresence } from "framer-motion";
import { Hand, Send, User, Home } from "lucide-react";

export function LearningView() {
  const {
    lessonAssets,
    currentScene,
    setCurrentScene,
    playerStatus,
    setPlayerStatus,
    chatHistory,
    setChatHistory,
    addChatMessage,
    setAppStage,
    user,
    resetSession
  } = useAppContext();

  const [chatInput, setChatInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [moduleComplete, setModuleComplete] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tutorAudioRef = useRef<HTMLAudioElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, isTyping]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) audioRef.current.pause();
      if (tutorAudioRef.current) tutorAudioRef.current.pause();
    };
  }, []);

  const advanceScene = () => {
    if (currentScene < 5) {
      setCurrentScene(prev => prev + 1);
    } else {
      setModuleComplete(true);
      setPlayerStatus("user-paused");
    }
  };

  const handleNextStep = () => {
    if (currentScene === 2) {
      triggerCheckpoint(0);
    } else if (currentScene === 4) {
      triggerCheckpoint(1);
    } else {
      advanceScene();
    }
  };

  const triggerCheckpoint = (checkpointIndex: number) => {
    setPlayerStatus("auto-paused-by-tutor");

    if (lessonAssets?.checkpoint_questions?.[checkpointIndex]) {
      const question = lessonAssets.checkpoint_questions[checkpointIndex];
      handleTutorResponse(`We have reached a checkpoint. Please read this checkpoint question out loud to me: "${question}"`, true);
    } else {
      setPlayerStatus("playing");
      advanceScene();
    }
  };

  // Main Scene Audio Engine
  useEffect(() => {
    if (!lessonAssets) return;

    if (playerStatus === "playing") {
      const audioUrl = lessonAssets.audio_urls[currentScene - 1];

      if (audioUrl) {
        // Only create a new Audio instance if the scene changed (prevent restarting on resume)
        if (!audioRef.current || audioRef.current.src !== audioUrl) {
          if (audioRef.current) audioRef.current.pause();
          audioRef.current = new Audio(audioUrl);

          audioRef.current.onended = handleNextStep;
        }

        // Play or resume
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch(e => {
            if (e.name !== 'AbortError') {
              console.error("Audio Playback Error:", e);
              // Fallback timer if audio fails to play due to browser policy
              const timer = setTimeout(handleNextStep, 8000);
            }
          });
        }
      } else {
        // Fallback timer if no audio URL is provided
        const timer = setTimeout(handleNextStep, 8000);
        return () => clearTimeout(timer);
      }
    } else {
      // Pause gracefully
      if (audioRef.current) audioRef.current.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentScene, playerStatus, lessonAssets]);

  if (!lessonAssets) return null;

  const handleRaiseHand = () => {
    setPlayerStatus("user-paused");
    if (audioRef.current) audioRef.current.pause();
    const msg = "I have a question.";
    addChatMessage({ id: Date.now().toString(), role: "user", text: msg });
    handleTutorResponse(msg);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const userMsg = chatInput;
    setChatInput("");
    addChatMessage({ id: Date.now().toString(), role: "user", text: userMsg });

    // Pause lesson audio when chatting
    if (playerStatus === "playing") {
      setPlayerStatus("user-paused");
    }

    handleTutorResponse(userMsg, false);
  };

  const handleTutorResponse = async (userMsg: string, isCheckpoint: boolean = false) => {
    setIsTyping(true);

    // Pause background scene audio
    if (audioRef.current) audioRef.current.pause();

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const currentAbortController = new AbortController();
    abortControllerRef.current = currentAbortController;

    try {
      const res = await fetch("/api/agent3-tutor", {
        method: "POST",
        body: JSON.stringify({
          rag_context: lessonAssets.rag_context,
          chatHistory: [...chatHistory, { role: "user", text: userMsg }],
          is_checkpoint: isCheckpoint
        }),
        signal: currentAbortController.signal
      });
      if (currentAbortController.signal.aborted) return;
      const data = await res.json();
      if (currentAbortController.signal.aborted) return;

      addChatMessage({
        id: Date.now().toString(),
        role: "tutor",
        text: data.response_text
      });

      // Play Dynamic Tutor TTS Audio
      if (data.audio_base64) {
        if (tutorAudioRef.current) tutorAudioRef.current.pause();
        const audio = new Audio(data.audio_base64);
        tutorAudioRef.current = audio;
        if (currentAbortController.signal.aborted) return;
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(e => { if (e.name !== 'AbortError') console.error(e) });
        }

        // If the user's answer was correct, auto resume the lesson after the tutor finishes speaking
        tutorAudioRef.current.onended = () => {
          if (data.is_correct) {
            setPlayerStatus("playing");
            advanceScene();
          }
        };
      } else if (data.is_correct) {
        // Fallback if no TTS available but answer is correct
        setTimeout(() => {
          setPlayerStatus("playing");
          advanceScene();
        }, 4000);
      }

    } catch (err: any) {
      if (err.name === 'AbortError') return;
      console.error(err);
      addChatMessage({
        id: Date.now().toString(),
        role: "tutor",
        text: "I encountered a connection error. Please try again or click 'Resume Lesson' to continue."
      });
    } finally {
      if (abortControllerRef.current === currentAbortController) {
        setIsTyping(false);
      }
    }
  };

  const handleExit = () => {
    if (audioRef.current) audioRef.current.pause();
    if (tutorAudioRef.current) tutorAudioRef.current.pause();
    if (abortControllerRef.current) abortControllerRef.current.abort();

    resetSession();
    setAppStage("landing");
  };

  const togglePlayback = () => {
    setPlayerStatus(playerStatus === "playing" ? "user-paused" : "playing");
  };

  return (
    <div className="flex flex-col md:flex-row h-screen w-full bg-slate-950 text-slate-50 overflow-hidden relative">
      {/* Global Exit Button */}
      <button
        onClick={handleExit}
        className="fixed top-6 left-6 z-50 p-3 bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-white rounded-full border border-slate-700/50 backdrop-blur-xl transition-all shadow-2xl hover:scale-105 active:scale-95 group"
        title="Exit to Dashboard"
      >
        <Home className="w-5 h-5 group-hover:-translate-y-0.5 transition-transform" />
      </button>

      {/* LEFT PANE: 60% Visual Player */}
      <div className={`relative transition-all duration-700 ease-in-out flex flex-col items-center justify-center px-6 pb-6 pt-20 md:px-8 md:pb-8 md:pt-24 ${playerStatus !== "playing" ? "md:w-1/2 opacity-60 grayscale-[30%]" : "md:w-3/5"} w-full h-1/2 md:h-full`}>

        {/* Progress Dots */}
        <div className="absolute top-8 flex gap-2 z-10">
          {[1, 2, 3, 4, 5].map((sceneIndex) => (
            <div
              key={sceneIndex}
              className={`h-2 rounded-full transition-all duration-300 ${sceneIndex === currentScene ? "w-8 bg-blue-500" : `w-3 bg-slate-600 ${playerStatus === "playing" ? "cursor-pointer" : "cursor-not-allowed opacity-50"}`}`}
              onClick={() => { if (playerStatus === "playing") setCurrentScene(sceneIndex); }}
            />
          ))}
        </div>

        {/* Ken Burns Image Container */}
        <div className="w-full h-full max-h-[70vh] rounded-2xl overflow-hidden relative shadow-2xl border border-slate-800 bg-slate-900 mt-12 md:mt-0">
          <AnimatePresence mode="wait">
            <motion.img
              key={currentScene}
              src={lessonAssets.image_urls[currentScene - 1]}
              alt={`Scene ${currentScene}`}
              className="absolute inset-0 w-full h-full object-contain"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.5, ease: "easeInOut" }}
            />
          </AnimatePresence>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-6 mt-6 md:mt-8 z-10 bg-slate-800/80 p-3 md:p-4 rounded-full backdrop-blur-md border border-slate-700 shadow-xl">

          <button
            onClick={handleRaiseHand}
            disabled={playerStatus !== "playing"}
            className="flex items-center gap-2 px-5 py-2.5 md:px-6 md:py-3 rounded-full bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:shadow-none disabled:cursor-not-allowed font-medium transition shadow-lg shadow-blue-500/30 text-sm md:text-base text-white"
          >
            <Hand className="w-4 h-4 md:w-5 md:h-5 text-white" /> Ask Question
          </button>
        </div>
      </div>

      {/* RIGHT PANE: 40% Tutor Chat */}
      <div className={`relative transition-all duration-700 ease-in-out border-t md:border-t-0 md:border-l border-slate-800 flex flex-col bg-slate-900 ${playerStatus !== "playing" ? "md:w-1/2 shadow-[-20px_0_50px_-15px_rgba(0,0,0,0.5)]" : "md:w-2/5"} w-full h-1/2 md:h-full`}>

        {/* Tutor Header */}
        <div className="p-4 md:p-6 border-b border-slate-800 flex items-center gap-4 bg-slate-900 z-10 shadow-sm shrink-0">
          <div className="relative">
            <div className={`w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center transition-colors duration-500 bg-slate-700 p-0.5 overflow-hidden`}>
              <img src="/avatar.png" alt="Tutor" className="w-full h-full object-cover rounded-full bg-slate-900/50" />
            </div>
          </div>
          <div>
            <h2 className="font-semibold text-base md:text-lg text-slate-100 font-outfit">AI Socratic Tutor</h2>
          </div>

          {moduleComplete ? (
            <button
              onClick={() => setAppStage("assessment")}
              className="ml-auto text-xs md:text-sm bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-full transition shadow-lg shadow-green-500/30 font-semibold font-outfit"
            >
              Go to Assessment
            </button>
          ) : playerStatus !== "playing" ? (
            <button
              onClick={() => {
                if (abortControllerRef.current) abortControllerRef.current.abort();
                if (tutorAudioRef.current) tutorAudioRef.current.pause();

                // If we resume while the tutor is thinking, remove the last user question 
                // so the tutor doesn't try to answer it at the next checkpoint.
                if (isTyping) {
                  setChatHistory(prev => {
                    if (prev.length > 0 && prev[prev.length - 1].role === "user") {
                      return prev.slice(0, -1);
                    }
                    return prev;
                  });
                }

                setIsTyping(false);

                if (playerStatus === "auto-paused-by-tutor") {
                  setPlayerStatus("playing");
                  advanceScene();
                } else {
                  setPlayerStatus("playing");
                }
              }}
              className="ml-auto text-xs md:text-sm bg-slate-800 hover:bg-slate-700 text-white px-3 py-1.5 md:px-4 md:py-2 rounded-full transition border border-slate-700 font-semibold font-outfit"
            >
              Resume Lesson
            </button>
          ) : null}
        </div>

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 md:space-y-6 scroll-smooth [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-700 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-600 transition-colors">
          {chatHistory.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500">
              <img src="/avatar.png" alt="Tutor Placeholder" className="w-16 h-16 md:w-20 md:h-20 mb-3 md:mb-4 opacity-60 rounded-full object-cover grayscale-[30%]" />
              <p className="text-sm md:text-base">I am your AI Socratic Tutor.</p>
              <p className="text-xs md:text-sm text-slate-600 mt-1">Raise your hand to pause and ask a question!</p>
            </div>
          ) : (
            chatHistory.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex gap-2 md:gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
              >
                <div className={`w-6 h-6 md:w-8 md:h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === "user" ? "bg-slate-700 overflow-hidden" : "bg-slate-700 p-0.5 overflow-hidden"}`}>
                  {msg.role === "user" ? (
                    user?.photoURL ? <img src={user.photoURL} alt="Me" referrerPolicy="no-referrer" className="w-full h-full object-cover" /> : <User className="w-3 h-3 md:w-4 md:h-4 text-white" />
                  ) : <img src="/avatar.png" alt="Tutor" className="w-full h-full object-cover rounded-full bg-slate-900/50" />}
                </div>
                <div className={`max-w-[85%] md:max-w-[80%] rounded-2xl p-3 md:p-4 text-sm md:text-base shadow-sm ${msg.role === "user" ? "bg-blue-600 text-white rounded-tr-sm" : "bg-slate-800 text-slate-200 border border-slate-700 rounded-tl-sm leading-relaxed"}`}>
                  {msg.text}
                </div>
              </motion.div>
            ))
          )}

          {isTyping && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-2 md:gap-3">
              <div className={`w-6 h-6 md:w-8 md:h-8 rounded-full flex items-center justify-center shrink-0 bg-slate-700 p-0.5 overflow-hidden`}>
                <img src="/avatar.png" alt="Tutor" className="w-full h-full object-cover rounded-full bg-slate-900/50" />
              </div>
              <div className="bg-slate-800 border border-slate-700 text-slate-200 rounded-2xl rounded-tl-sm p-3 md:p-4 flex gap-1 items-center shadow-sm">
                <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </motion.div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Chat Input */}
        <div className="p-3 md:p-4 bg-slate-900 border-t border-slate-800 shrink-0 shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.5)] z-10">
          <form onSubmit={handleSendMessage} className="relative">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={playerStatus === "playing" ? "Raise hand to talk..." : "Ask the Tutor..."}
              disabled={isTyping || playerStatus === "playing"}
              className="w-full bg-slate-800 border border-slate-700 rounded-full py-3 md:py-4 pl-4 md:pl-6 pr-12 md:pr-14 text-sm md:text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            />
            <button
              type="submit"
              disabled={!chatInput.trim() || isTyping || playerStatus === "playing"}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 md:p-2 bg-blue-600 text-white rounded-full hover:bg-blue-500 disabled:opacity-50 disabled:bg-slate-700 disabled:cursor-not-allowed transition z-10"
            >
              <Send className="w-4 h-4 md:w-5 md:h-5 text-white" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
