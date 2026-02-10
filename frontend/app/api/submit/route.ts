/**
 * POST /api/submit — proxy the file upload to the FastAPI backend.
 *
 * Reads the Authorization header from the client and forwards it
 * along with the multipart form data.
 */

import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8000";

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader) {
      return NextResponse.json(
        { detail: "Missing Authorization header" },
        { status: 401 },
      );
    }

    // Forward the multipart body as-is to the backend
    const formData = await request.formData();

    const backendForm = new FormData();
    const file = formData.get("file");
    if (!file) {
      return NextResponse.json({ detail: "No file provided" }, { status: 400 });
    }
    backendForm.append("file", file);

    const backendRes = await fetch(`${BACKEND_URL}/submit`, {
      method: "POST",
      headers: { Authorization: authHeader },
      body: backendForm,
    });

    const data = await backendRes.json();

    return NextResponse.json(data, { status: backendRes.status });
  } catch (error: any) {
    console.error("[/api/submit] proxy error:", error);
    return NextResponse.json(
      { detail: "Internal proxy error" },
      { status: 502 },
    );
  }
}
