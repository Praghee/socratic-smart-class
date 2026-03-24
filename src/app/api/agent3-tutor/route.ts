import { NextResponse } from "next/server";
import { LlmAgent, Runner, InMemorySessionService, stringifyContent } from "@google/adk";
import textToSpeech from "@google-cloud/text-to-speech";

const ttsClient = new textToSpeech.TextToSpeechClient();
const sessionService = new InMemorySessionService();

export async function POST(req: Request) {
  try {
    const { chatHistory, rag_context, is_checkpoint } = await req.json();

    const agent = new LlmAgent({
      name: "SocraticTutor",
      model: "gemini-2.5-flash",
      instruction: `You are an AI Tutor. Base your knowledge on this context:
${rag_context}

Evaluate the user's latest message based on the Chat History.
CRITICAL RULES FOR RESPONDING:
0. IF is_checkpoint is true (Check Flag: ${is_checkpoint}): You MUST ONLY repeat the provided checkpoint question out loud verbatim. DO NOT answer or acknowledge any previous user questions in the chat log. Completely ignore all previous conversations. Set "is_correct": false.
1. IF the user's latest message tells you "We have reached a checkpoint...": You MUST ONLY repeat the provided checkpoint question out loud verbatim. DO NOT answer or acknowledge any previous user questions in the chat log. Completely ignore all previous conversations. Set "is_correct": false.
2. IF the user asks a direct question initiated by them (e.g. asking for an explanation of a concept), answer them DIRECTLY and simply. Do NOT use the Socratic method here. Just explain the answer clearly. set "is_correct": false so the lesson stays paused.
3. IF the user is attempting to answer an interrupted "checkpoint question" that YOU previously asked them:
   - EVALUATE FOR COMPLETENESS: Does the question require multiple elements (e.g., a "list" of items, multiple steps)? If the user's answer is only partially correct (e.g., they named 1 out of 3 things), you MUST set "is_correct": false. Praise what they got right, but ask them Socratic questions to figure out the REST of the answer. Do NOT give them the rest of the answer yourself.
   - If their answer is completely fully correct and answers the entire question: set "is_correct": true. Start your response with clear praise (e.g., "Good thought!", "You got it!"), briefly summarize the correct details for completeness, and tell them the lesson will continue.
   - If their answer is completely wrong AND completely irrelevant: set "is_correct": false. 
     ACTION: Specifically analyze the user's reply to see where they are mistaken. DO NOT use generic phrases like "What part is confusing?". Instead, use the Socratic method: Briefly acknowledge their effort, point out a single relevant detail from the context that might guide them, and ask ONE simple, targeted question to help them realize their error and arrive at the correct answer themselves.
     CRITICAL: NEVER use generic "help" phrases like "Let's think about this together" or "What part is confusing?". Always be specific to the student's latest input.
   - CRITICAL 5-TRY RULE: Count how many times the user has attempted to answer this specific checkpoint question based on the Chat History. If this is their 5th incorrect attempt (whether fully wrong or just partial), you MUST STOP the Socratic method. Give them the full, complete correct answer, explain it clearly, praise their effort, and set "is_correct": true to unblock the lesson.
CRITICAL RULE 4: DO NOT use any markdown formatting (like **asterisks**) in your response_text. Use raw plain text suitable for voice synthesis.

You must return ONLY a JSON object:
{
  "response_text": "your spoken answer",
  "is_correct": true or false
}
Return ONLY valid raw JSON without markdown formatting.`
    });

    const formattedHistory = chatHistory.map((m: any) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.text}`).join('\n');

    const runner = new Runner({ appName: "App", agent, sessionService });
    const stream = runner.runEphemeral({
      userId: "user",
      newMessage: { role: "user", parts: [{ text: `Chat History:\n${formattedHistory}\n\nAnalyze the latest Student message and respond accordingly.` }] }
    });

    let textOut = "";
    for await (const event of stream) {
      textOut += stringifyContent(event) || "";
    }

    const cleanedText = textOut.replace(/```json/g, "").replace(/```/g, "").trim();

    let payload;
    try {
      payload = JSON.parse(cleanedText);
    } catch (e) {
      // Fallback: if JSON parse fails, try to extract response_text with regex, or just use the cleanedText
      const responseMatch = cleanedText.match(/"response_text":\s*"([^"]+)"/);
      const isCorrectMatch = cleanedText.match(/"is_correct":\s*(true|false)/);

      payload = {
        response_text: responseMatch ? responseMatch[1] : (cleanedText.slice(0, 1000) || "I'm having a little trouble thinking right now. Let's try that again. What's on your mind?"),
        is_correct: isCorrectMatch ? isCorrectMatch[1] === "true" : false
      };
      console.warn("Tutor JSON parse failed, using extracted text fallback.");
    }

    // Generate Audio via Google Cloud TTS
    let audio_base64 = "";
    try {
      payload.response_text = payload.response_text.replace(/[*#_`~]/g, "");
      const request = {
        input: { text: payload.response_text },
        voice: { languageCode: 'en-US', name: 'en-US-Journey-F' },
        audioConfig: { audioEncoding: 'MP3' as const },
      };
      const [response] = await ttsClient.synthesizeSpeech(request);
      audio_base64 = `data:audio/mp3;base64,${Buffer.from(response.audioContent as Uint8Array).toString('base64')}`;
    } catch (err) {
      console.error("TTS Error:", err);
    }

    return NextResponse.json({
      ...payload,
      audio_base64
    });

  } catch (error: any) {
    return NextResponse.json({ error: "Failed to process tutor", details: error.message }, { status: 500 });
  }
}
