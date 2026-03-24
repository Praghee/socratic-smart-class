export interface StoredLearning {
  id: string;
  path: string; // The GCS folder path
  userId: string;
  topic: string;
  timestamp: { seconds: number };
  rag_content: string;
  bulleted_notes: string[];
  script_segments: string[];
  image_urls: string[];
  audio_urls: string[];
  mind_map_url: string;
  pdf_url?: string;
  notes_pdf_url?: string;
  checkpoint_questions: string[];
}

/**
 * Saves a complete lesson to GCS via the server-side History API.
 */
export async function saveLearningToCloud(userId: string, topic: string, assets: any, pdf?: string, notesPdf?: string): Promise<void> {
  const response = await fetch("/api/history", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, topic, assets, pdf, notesPdf }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to save learning to cloud");
  }
}

/**
 * Retrieves the learning history for a user via the server-side History API.
 */
export async function getLearningHistory(userId: string): Promise<StoredLearning[]> {
  const response = await fetch(`/api/history?userId=${userId}`);
  if (!response.ok) {
    const error = await response.json();
    console.error("Load history error:", error);
    return [];
  }
  return response.json();
}

/**
 * Deletes a learning via the server-side History API.
 */
export async function deleteLearning(path: string): Promise<void> {
  const response = await fetch(`/api/history?path=${encodeURIComponent(path)}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to delete learning");
  }
}
