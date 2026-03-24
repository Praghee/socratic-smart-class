import { Storage } from "@google-cloud/storage";
import { NextResponse } from "next/server";

// Helper for lazy initialization to avoid build-time environment errors
function getStorage() {
  const projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const bucketName = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "";

  if (!bucketName) {
    throw new Error("Missing NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET environment variable.");
  }

  const storage = new Storage({ projectId });
  const bucket = storage.bucket(bucketName);
  return { storage, bucket };
}

export async function POST(req: Request) {
  try {
    const { userId, topic, assets, pdf, notesPdf } = await req.json();
    if (!userId || !topic || !assets) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const { bucket } = getStorage();

    const timestamp = Date.now();
    const folder = `users/${userId}/learnings/${topic}_${timestamp}`;

    // Helper to upload binary (base64) or text
    const uploadFile = async (path: string, content: string | Buffer, contentType: string) => {
      const file = bucket.file(path);
      await file.save(content, {
        metadata: { contentType },
      });
      // Use the proxy URL for the frontend
      return `/api/history/asset?path=${encodeURIComponent(path)}`;
    };

    // 1. Upload Images (base64)
    const imageUrls = await Promise.all(
      assets.image_urls.map((base64: string, i: number) => {
        const buffer = Buffer.from(base64.split(",")[1] || base64, "base64");
        return uploadFile(`${folder}/scene_${i+1}.jpg`, buffer, "image/jpeg");
      })
    );

    // 2. Upload Audio (base64)
    const audioUrls = await Promise.all(
      assets.audio_urls.map((base64: string, i: number) => {
        const buffer = Buffer.from(base64.split(",")[1] || base64, "base64");
        return uploadFile(`${folder}/audio_${i+1}.mp3`, buffer, "audio/mpeg");
      })
    );

    // 3. Upload Mind Map (base64)
    const mmBuffer = Buffer.from(assets.mind_map_url.split(",")[1] || assets.mind_map_url, "base64");
    const mindMapUrl = await uploadFile(`${folder}/mind_map.jpg`, mmBuffer, "image/jpeg");

    // 4. Upload RAG & Notes (text)
    await uploadFile(`${folder}/rag_content.txt`, assets.rag_context, "text/plain");
    await uploadFile(`${folder}/short_notes.txt`, assets.bulleted_notes.join("\n"), "text/plain");

    // 5. Upload Source PDF (if available)
    let pdfUrl = null;
    if (pdf) {
      const pdfBuffer = Buffer.from(pdf.split(",")[1] || pdf, "base64");
      pdfUrl = await uploadFile(`${folder}/source.pdf`, pdfBuffer, "application/pdf");
    }

    // 6. Upload Generated Academic Notes PDF (if available)
    let notesPdfUrl = null;
    if (notesPdf) {
      const notesPdfBuffer = Buffer.from(notesPdf.split(",")[1] || notesPdf, "base64");
      notesPdfUrl = await uploadFile(`${folder}/academic_notes.pdf`, notesPdfBuffer, "application/pdf");
    }

    // 7. Upload Manifest (JSON)
    const manifest = {
      id: `${topic}_${timestamp}`,
      topic,
      timestamp: { seconds: Math.floor(timestamp / 1000) },
      rag_content: assets.rag_context,
      bulleted_notes: assets.bulleted_notes,
      script_segments: assets.script_segments,
      image_urls: imageUrls,
      audio_urls: audioUrls,
      mind_map_url: mindMapUrl,
      pdf_url: pdfUrl,
      notes_pdf_url: notesPdfUrl,
      checkpoint_questions: assets.checkpoint_questions || []
    };
    await uploadFile(`${folder}/lesson_manifest.json`, JSON.stringify(manifest, null, 2), "application/json");

    return NextResponse.json({ success: true, manifest });
  } catch (err: any) {
    console.error("Save history error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const { bucket } = getStorage();
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    if (!userId) return NextResponse.json({ error: "Missing userId" }, { status: 400 });

    const prefix = `users/${userId}/learnings/`;
    const [files] = await bucket.getFiles({ prefix });

    // Filter for manifest files
    const manifestFiles = files.filter(f => f.name.endsWith("lesson_manifest.json"));
    
    // Fetch content of each manifest
    const learnings = await Promise.all(
      manifestFiles.map(async (f) => {
        const [content] = await f.download();
        const data = JSON.parse(content.toString());
        
        // Dynamic URL Rewriting: Ensure all URLs point to the proxy
        const folder = f.name.replace("/lesson_manifest.json", "");
        const rewrite = (url: string | null) => {
          if (!url) return null;
          // If it's a legacy Firebase URL, extract the path and point to proxy
          if (typeof url === 'string' && url.includes("firebasestorage.googleapis.com")) {
            const match = url.match(/o\/(.*?)\?/);
            if (match) {
              return `/api/history/asset?path=${match[1]}`;
            }
          }
          return url;
        };

        if (data.image_urls) data.image_urls = data.image_urls.map(rewrite);
        if (data.audio_urls) data.audio_urls = data.audio_urls.map(rewrite);
        if (data.mind_map_url) data.mind_map_url = rewrite(data.mind_map_url);
        if (data.pdf_url) data.pdf_url = rewrite(data.pdf_url);
        if (data.notes_pdf_url) data.notes_pdf_url = rewrite(data.notes_pdf_url);

        return { 
          id: f.name.replace(`${prefix}`, "").replace("/lesson_manifest.json", ""),
          path: folder,
          ...data 
        };
      })
    );

    // Sort by timestamp (desc)
    learnings.sort((a, b) => b.timestamp.seconds - a.timestamp.seconds);

    return NextResponse.json(learnings);
  } catch (err: any) {
    console.error("Get history error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { bucket } = getStorage();
    const { searchParams } = new URL(req.url);
    const path = searchParams.get("path"); // This is the folder path
    if (!path) return NextResponse.json({ error: "Missing path" }, { status: 400 });

    // Delete all files matching the prefix (this removes the 'folder' and everything inside)
    await bucket.deleteFiles({ prefix: path });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Delete history error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
