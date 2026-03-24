"use client";

import React, { createContext, useContext, useState, ReactNode, useEffect } from "react";
import { auth, googleProvider } from "@/lib/firebase";
import { onAuthStateChanged, signInWithPopup, signOut, User } from "firebase/auth";

type AppStage = "landing" | "loading" | "learning" | "assessment" | "results";
type PlayerStatus = "playing" | "auto-paused-by-tutor" | "user-paused";

export interface LessonAssets {
  rag_context: string;
  bulleted_notes: string[];
  script_segments: string[];
  image_urls: string[];
  mind_map_url: string;
  audio_urls: string[];
  checkpoint_questions?: string[];
  pdf_url?: string;
  notes_pdf_url?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "tutor";
  text: string;
}

interface AppContextProps {
  appStage: AppStage;
  setAppStage: (stage: AppStage) => void;
  playerStatus: PlayerStatus;
  setPlayerStatus: (status: PlayerStatus) => void;
  currentScene: number;
  setCurrentScene: (scene: number | ((prev: number) => number)) => void;
  lessonAssets: LessonAssets | null;
  setLessonAssets: (assets: LessonAssets) => void;
  chatHistory: ChatMessage[];
  setChatHistory: (history: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => void;
  addChatMessage: (msg: ChatMessage) => void;
  assessmentData: any;
  setAssessmentData: (data: any) => void;
  assessmentScore: number | null;
  setAssessmentScore: (score: number | null) => void;
  user: User | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  userLearnings: any[];
  setUserLearnings: React.Dispatch<React.SetStateAction<any[]>>;
  resetSession: () => void;
}

const AppContext = createContext<AppContextProps | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [appStage, setAppStage] = useState<AppStage>("landing");
  const [playerStatus, setPlayerStatus] = useState<PlayerStatus>("playing");
  const [currentScene, setCurrentScene] = useState<number>(1);
  const [lessonAssets, setLessonAssets] = useState<LessonAssets | null>(null);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [assessmentData, setAssessmentData] = useState<any>(null);
  const [assessmentScore, setAssessmentScore] = useState<number | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [userLearnings, setUserLearnings] = useState<any[]>([]);

  // Auth sync
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return () => unsubscribe();
  }, []);

  const login = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error("Login failed", err);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("Logout failed", err);
    }
  };

  const addChatMessage = (msg: ChatMessage) => {
    setChatHistory((prev) => [...prev, msg]);
  };

  const resetSession = () => {
    setLessonAssets(null);
    setAssessmentData(null);
    setAssessmentScore(null);
    setCurrentScene(1);
    setPlayerStatus("playing");
    setChatHistory([]);
  };

  return (
    <AppContext.Provider
      value={{
        appStage,
        setAppStage,
        playerStatus,
        setPlayerStatus,
        currentScene,
        setCurrentScene,
        lessonAssets,
        setLessonAssets,
        chatHistory,
        setChatHistory,
        addChatMessage,
        assessmentData,
        setAssessmentData,
        assessmentScore,
        setAssessmentScore,
        user,
        login,
        logout,
        userLearnings,
        setUserLearnings,
        resetSession,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useAppContext must be used within an AppProvider");
  }
  return context;
}
