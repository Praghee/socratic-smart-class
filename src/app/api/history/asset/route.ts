import { Storage } from "@google-cloud/storage";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  try {
    const projectId = process.env.GOOGLE_CLOUD_PROJECT || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    const bucketName = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "";

    if (!bucketName) {
      console.error("Missing NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET environment variable.");
      return NextResponse.json({ error: "Storage configuration error" }, { status: 500 });
    }

    const storage = new Storage({ projectId });
    const bucket = storage.bucket(bucketName);

    const { searchParams } = new URL(req.url);
    const path = searchParams.get("path");
    if (!path) return NextResponse.json({ error: "Missing path" }, { status: 400 });

    const file = bucket.file(path);
    const [exists] = await file.exists();
    if (!exists) return NextResponse.json({ error: "File not found" }, { status: 404 });

    const [metadata] = await file.getMetadata();
    const [content] = await file.download();

    return new Response(new Uint8Array(content), {
      headers: {
        "Content-Type": metadata.contentType || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (err: any) {
    console.error("Asset proxy error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
