"use client";

import { useAppContext } from "@/context/AppContext";
import { LandingView } from "@/components/views/LandingView";
import { LearningView } from "@/components/views/LearningView";
import { AssessmentView } from "@/components/views/AssessmentView";
import { ResultsView } from "@/components/views/ResultsView";

export default function Home() {
  const { appStage } = useAppContext();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 text-white">
      {(appStage === "landing" || appStage === "loading") && <LandingView />}
      {appStage === "learning" && <LearningView />}
      {appStage === "assessment" && <AssessmentView />}
      {appStage === "results" && <ResultsView />}
    </main>
  );
}
