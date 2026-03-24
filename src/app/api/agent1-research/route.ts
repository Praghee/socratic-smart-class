import { NextResponse } from "next/server";
import { LlmAgent, Runner, InMemorySessionService, stringifyContent } from "@google/adk";

const sessionService = new InMemorySessionService();

export async function POST(req: Request) {
  try {
    const { topic, difficulty, pdfBase64, pdfMime } = await req.json();
    const targetLevel = difficulty || "High School (Grade 5-10)";

    // 1. Text Generation via ADK
    const lessonLevel = "High School (Grade 5-10)";

    // 1. Text Generation via ADK
    const agent = new LlmAgent({
      name: "Researcher",
      model: "gemini-2.5-flash",
      instruction: `You are an expert academic researcher. The user wants to learn about: "${topic}".
CRITICAL CURRICULUM RULE: You MUST tailor ALL of the educational content entirely for a ${targetLevel} comprehension level.

SOURCE INSTRUCTIONS:
- If a document (PDF) is provided in the message parts, you MUST prioritize its technical information as the foundation for the lesson.
- Distill complex data from the source into the requested ${targetLevel} level.
- If no document is provided, use your internal academic knowledge.

Format your output EXACTLY as this JSON structure:
{
  "rag_context": "Deep, comprehensive academic research matching ${targetLevel}. DO NOT USE MARKDOWN (NO ASTERISKS, NO HASHES).",
  "bulleted_notes": ["point 1", "point 2", "point 3", "point 4", "point 5", "point 6", "point 7", "point 8", "point 9", "point 10"]
}
CRITICAL: Gather exactly 10 facts. Each fact MUST be exactly two sentences long (approximately 30-40 words) to ensure it wraps to exactly two lines in the PDF.
Return ONLY valid raw JSON.`
    });

    const runner = new Runner({ appName: "App", agent, sessionService });

    const parts: any[] = [{ text: `Topic to research: ${topic}` }];
    if (pdfBase64 && pdfMime) {
      parts.push({
        inlineData: {
          data: pdfBase64,
          mimeType: pdfMime
        }
      });
    }

    const stream = runner.runEphemeral({
      userId: "user",
      newMessage: { role: "user", parts }
    });

    let textOut = "";
    for await (const event of stream) {
      textOut += stringifyContent(event) || "";
    }

    const cleanedText = textOut.replace(/json/g, "").replace(/```/g, "").trim();

    let parsedData;
    try {
      if (!cleanedText) throw new Error("Empty ADK Response");
      parsedData = JSON.parse(cleanedText);
    } catch (e) {
      console.warn("Processing fallback for Research Agent");
      parsedData = { rag_context: "Fallback context.", bulleted_notes: ["Topic details"] };
    }

    return NextResponse.json(parsedData);
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to process", details: error.message }, { status: 500 });
  }
}
