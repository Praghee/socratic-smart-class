# Socratic Smart Class

**The Multi-Agent AI that Cures Passive Learning.**

Socratic Smart Class is an instant, personalized, audio-visual classroom experience. It transforms passive content consumption into active, deep comprehension by using a sophisticated multi-agent AI architecture to guide students through any topic using the Socratic method.

[Watch the Demo on YouTube](https://www.youtube.com/watch?v=w0hBL5Kd0lI)

---

## 🚨 The Problem
Watching videos or reading articles is passive. When students get stuck, they tune out. Traditional education is one-to-many, leaving no room for personalized, interactive guidance at scale.

## ✨ The Solution
Socratic Smart Class creates an personalized classroom on the fly. It doesn’t just lecture; it pauses, asks questions, listens to student answers, and guides them toward the truth. It's built to inspire critical thinking rather than just providing answers.

---

## ⚙️ Multi-Agent Architecture
The platform leverages four specialized AI agents working in concert:

1.  **The Researcher**: Instantly mines facts from any topic or PDF to build a custom knowledge base (RAG).
2.  **The Visual Director**: Transforms knowledge into a 5-scene narrated experience, generating scripts, images, and voiceovers.
3.  **The Socratic Tutor**: The heart of the app. It engages the student in a real-time, voice-enabled chat, using probing questions to nudge them toward the correct answer.
4.  **The Assessor**: Generates custom quizzes and downloadable PDF study guides with interactive mind maps based specifically on what was learned.

---

## 🛠️ The Google Tech Stack
Built entirely on Google’s cutting-edge cloud and AI ecosystem:

- **The Brains**: **Gemini 2.5 Flash** powers the reasoning and dialogue for all agents.
- **The Conductor**: **Google ADK (Agent Development Kit)** orchestrates the seamless context passing between agents.
- **The Media**: **Gemini Image Models** (Vertex AI) generate scene visuals, and **Google Cloud TTS** provides human-like narration.
- **The Infrastructure**: **Google Cloud Run** for serverless hosting, **Google Cloud Storage** for media assets, and **Firebase** for real-time state and authentication.

---

## 🚀 Local Setup

### Prerequisites
- Node.js 20+
- A Google Cloud Project with Vertex AI and Cloud TTS enabled.
- A Firebase Project.

### Installation
1.  Clone the repository.
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Create a `.env.local` file based on `.env.local.example`:
    ```bash
    cp .env.local.example .env.local
    ```
4.  Fill in your API keys and project IDs in `.env.local`.

### Running the App
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to start learning.

---

## ☁️ Deployment
The application is optimized for **Google Cloud Run**.
1.  Build the image using Cloud Build:
    ```bash
    gcloud builds submit --config cloudbuild.yaml --substitutions="_NEXT_PUBLIC_FIREBASE_API_KEY=your_key,..."
    ```
2.  Deploy to Cloud Run:
    ```bash
    gcloud run deploy socratic-smart-class --image gcr.io/your-project/socratic-smart-class --platform managed --region us-central1 --allow-unauthenticated --set-env-vars="GEMINI_API_KEY=...,..."
    ```

---

## 📄 License
MIT
