import { NextResponse } from "next/server";
import { LlmAgent, Runner, InMemorySessionService, stringifyContent } from "@google/adk";

const sessionService = new InMemorySessionService();

export async function POST(req: Request) {
  try {
    const { rag_context, questions, answers } = await req.json();

    const agent = new LlmAgent({
      name: "AssessmentEvaluator",
      model: "gemini-2.5-flash",
      instruction: `You are an Academic Evaluator for High School (Grade 5-10) level.
Context:
${rag_context}

If the user has NOT provided answers, generate a 5-question quiz based on the context. You must include exactly one of each type:
1. "single-choice": A standard MCQ with 4 options.
2. "true-false": A boolean statement.
3. "fill-in-the-blanks": A sentence with a "___" placeholder.
4. "multiple-choice": A question where multiple options are correct.
5. "short-answer": A question requiring a short written explanation.

Return JSON exactly like this:
{
  "questions": [
    { "id": "q1", "type": "single-choice", "text": "...", "options": ["A", "B", "C", "D"], "correctAnswer": "A" },
    { "id": "q2", "type": "true-false", "text": "...", "options": ["True", "False"], "correctAnswer": "True" },
    { "id": "q3", "type": "fill-in-the-blanks", "text": "Parsing is the process of ___. ", "correctAnswer": "analyzing syntax" },
    { "id": "q4", "type": "multiple-choice", "text": "Select all that apply...", "options": ["A", "B", "C", "D"], "correctAnswer": ["A", "C"] },
    { "id": "q5", "type": "short-answer", "text": "Explain the concept of..." }
  ]
}

If the user HAS provided answers, evaluate them out of 100 on correctness against the Context and the original Questions. Return JSON exactly like this:
{
  "score_percentage": 85,
  "feedback_strings": {
    "positive": ["Praise 1", "Praise 2"],
    "constructive": ["Improvement 1"]
  },
  "question_breakdown": [
    {
      "id": "q1",
      "question": "...",
      "user_answer": "...",
      "correct_answer": "...",
      "is_correct": false,
      "explanation": "Brief explanation of why"
    }
  ]
}

Return ONLY valid raw JSON without markdown formatting (\`\`\`json).`
    });

    const promptParams = answers 
      ? `Original Questions: ${JSON.stringify(questions)}\n\nUser Answers: ${JSON.stringify(answers)}\n\nPlease evaluate them.`
      : `Please generate the 3-question quiz based on the context.`;

    const runner = new Runner({ appName: "App", agent, sessionService });
    const stream = runner.runEphemeral({
      userId: "user",
      newMessage: { role: "user", parts: [{ text: promptParams }] }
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
      throw new Error("Failed to parse Agent 4 output");
    }

    return NextResponse.json(payload);
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to generate assessment", details: error.message }, { status: 500 });
  }
}
