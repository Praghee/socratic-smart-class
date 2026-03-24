import { NextResponse } from "next/server";
import { LlmAgent, Runner, InMemorySessionService, stringifyContent } from "@google/adk";
import { GoogleGenAI } from "@google/genai";
import textToSpeech from "@google-cloud/text-to-speech";

const ttsClient = new textToSpeech.TextToSpeechClient();
const sessionService = new InMemorySessionService();

export async function POST(req: Request) {
  try {
    const { topic, rag_context } = await req.json();
    const lessonLevel = "High School (Grade 5-10)";

    // 1. Text Generation via ADK
    const agent = new LlmAgent({
      name: "VisualDirector",
      model: "gemini-2.5-flash",
      instruction: `You are a Visual Content Director creating educational content about "${topic}" and Base your knowledge on this context:
${rag_context}.
CRITICAL RULE 1: You MUST base your entire output—both the visual image prompts and the narrative script—STRICTLY on the provided research context.
CRITICAL RULE 2: The narrative text (script) must be tailored strictly for a ${lessonLevel} comprehension level. Avoid complex jargon if it doesn't match the level. Keep the explanations accessible. DO NOT use any markdown formatting (like **asterisks**). The text must be raw, plain English ready for a Text-to-Speech engine.
Generate 5 engaging narrative script segments for 5 scenes based on the research.
Generate 6 highly detailed visual image prompts (5 for the scenes, 1 for a mind map).
CRITICAL RULE 3 (Style Consistency): All 5 scenes MUST follow the exact same visual style: "Clean, professional educational digital art, with cinematic lighting and a harmonious color palette." 
CRITICAL RULE 4 (Minimal Functional Labels): Use EXTREMELY FEW WORDS. Each image MUST include only 1 to 3 isolated, highly vital words to label the primary subject. Absolutely NO sentences, paragraphs, or blocks of explanation text. The image generator will strictly inject ONLY these words.
Based on your knowledge on this context:
${rag_context}. Specifically name and describe the subjects—and precisely 1-3 individual words (functional labels) should be visibly written on the image.
Finally, generate 2 specific, challenging Checkpoint Questions based on the research content to ask the student directly after Scene 2 and Scene 4. These MUST be strictly formatted as conversational, direct interrogative questions (e.g., "Why does the mitochondria produce ATP?") meant for the student to listen to and answer out loud verbatim.

You MUST return a JSON object with this exact structure:
{
  "scenes": [
    {
      "narration": "a 2-3 sentence explanation for the student (Grade 5-10 level)",
      "image_description": "a technical description for the image generator",
      "labels": ["word1", "word2", "word3"]
    }
  ],
  "mind_map_prompt": "prompt for the mind map",
  "mind_map_labels": ["concept1", "concept2", "concept3", "concept4", "concept5", "concept6", "concept7", "concept8"],
  "checkpoint_questions": ["question to ask after scene 2", "question to ask after scene 4"]
}
CRITICAL: You must provide EXACTLY 5 scenes in the 'scenes' array.
CRITICAL: Each scene's 'labels' array MUST contain between 1 and 3 extremely vital, high-precision words.
CRITICAL: The 'mind_map_labels' array MUST contain between 5 and 8 key concept words to be visibly and crisply written on the mind map without any floating artifact.
Return ONLY valid JSON.`
    });

    const runner = new Runner({ appName: "App", agent, sessionService });
    const stream = runner.runEphemeral({
      userId: "user",
      newMessage: { role: "user", parts: [{ text: `Topic: ${topic}\n\nContext:\n${rag_context}` }] }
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
      throw new Error("Failed to parse Agent 2 output");
    }

    // 2. Image Generation via Google Gen AI (Imagen 3)
    const ai = new GoogleGenAI(process.env.GOOGLE_CLOUD_PROJECT ? {
      vertexai: true,
      project: process.env.GOOGLE_CLOUD_PROJECT,
      location: process.env.GOOGLE_CLOUD_LOCATION || 'us-central1'
    } : {});

    const image_urls: string[] = [];
    const script_segments: string[] = [];

    for (const scene of payload.scenes) {
      script_segments.push(scene.narration);

      const labelsPart = scene.labels && scene.labels.length > 0
        ? `TEXT INJECTION: You MUST render ONLY these specific words visibly: ${scene.labels.map((l: any) => `"${l}"`).join(', ')}. CRITICAL: DO NOT include any other text or words or sentences and spelling must be correct.`
        : "TEXT INJECTION: DO NOT include any text or labels in this image.";

      const img_prompt = `Professional educational digital art of ${topic}. Style: Clean, cinematic, harmonious palette. Visualizing: ${scene.image_description}. ${labelsPart} CRITICAL: Use less words. NO sentences or long explanations. The words in the image should have clean crisp, sharp edges of the words and no extra words or characters other than labels or floating artifacts.`;

      const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt: img_prompt,
        config: {
          numberOfImages: 1,
          aspectRatio: "16:9",
          outputMimeType: "image/jpeg"
        }
      });

      const base64Image = response.generatedImages?.[0]?.image?.imageBytes;

      if (base64Image) {
        image_urls.push(`data:image/jpeg;base64,${base64Image}`);
      } else {
        throw new Error("No image bytes returned from Imagen for scene.");
      }
    }

    let mind_map_url = "";
    const mmLabelsPart = payload.mind_map_labels && payload.mind_map_labels.length > 0
      ? `TEXT INJECTION: You MUST render ONLY these specific words visibly: ${payload.mind_map_labels.map((l: any) => `"${l}"`).join(', ')}. DO NOT include any other text, sentences, or paragraphs.`
      : "TEXT INJECTION: DO NOT include any text in this image.";

    const mindmap_prompt = `A clean, minimalist educational mind map structure, modern vector art, representing the topic "${topic}": ${payload.mind_map_prompt}. ${mmLabelsPart} CRITICAL: Extremely sparse text, perfectly crisp, disentangled, and non-blurry labels. Use less words to explain the subject. NO sentences or paragraph. The words in the image should have clean crisp, sharp edges of the words and no extra words or characters other than labels or floating artifacts.`;

    const mmResponse = await ai.models.generateImages({
      model: 'imagen-4.0-generate-001',
      prompt: mindmap_prompt,
      config: {
        numberOfImages: 1,
        aspectRatio: "16:9",
        outputMimeType: "image/jpeg"
      }
    });

    const mmBase64Image = mmResponse.generatedImages?.[0]?.image?.imageBytes;

    if (mmBase64Image) {
      mind_map_url = `data:image/jpeg;base64,${mmBase64Image}`;
    } else {
      throw new Error("No image bytes returned from Imagen for mind map.");
    }

    // 3. Audio Generation (Google Cloud TTS)
    const audio_urls: string[] = [];
    for (let i = 0; i < script_segments.length; i++) {
      const cleanText = script_segments[i].replace(/[*#_`~]/g, "");
      script_segments[i] = cleanText;

      try {
        const request = {
          input: { text: cleanText },
          voice: { languageCode: 'en-US', name: 'en-US-Journey-F' },
          audioConfig: { audioEncoding: 'MP3' as const },
        };
        const [response] = await ttsClient.synthesizeSpeech(request);
        const base64 = Buffer.from(response.audioContent as Uint8Array).toString('base64');
        audio_urls.push(`data:audio/mp3;base64,${base64}`);
      } catch (err) {
        audio_urls.push("");
      }
    }

    return NextResponse.json({
      script_segments,
      checkpoint_questions: payload.checkpoint_questions,
      image_urls,
      mind_map_url,
      audio_urls
    });

  } catch (error: any) {
    return NextResponse.json({ error: "Failed Agent 2", details: error.message }, { status: 500 });
  }
}
