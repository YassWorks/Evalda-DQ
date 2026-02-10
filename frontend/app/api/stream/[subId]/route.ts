/**
 * GET /api/stream/[subId] — proxy SSE from the FastAPI backend.
 *
 * The JWT is passed via the `token` query parameter (since EventSource
 * does not support custom headers).
 */

import { NextRequest } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8000";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ subId: string }> },
) {
  const { subId } = await params;
  const token = request.nextUrl.searchParams.get("token");

  if (!token) {
    return new Response(JSON.stringify({ detail: "Missing token" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const backendRes = await fetch(`${BACKEND_URL}/stream/${subId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "text/event-stream",
      },
    });

    if (!backendRes.ok) {
      const text = await backendRes.text();
      return new Response(text, {
        status: backendRes.status,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Pipe the SSE stream from the backend to the client
    return new Response(backendRes.body, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error: any) {
    console.error("[/api/stream] proxy error:", error);
    return new Response(JSON.stringify({ detail: "Internal proxy error" }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }
}
