/**
 * Direct client-to-backend file upload.
 *
 * This bypasses the Next.js server action (which runs as a Vercel serverless
 * function) to avoid the 4.5 MB body-size limit that causes
 * FUNCTION_PAYLOAD_TOO_LARGE errors.
 */

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";

export async function submitSolutionDirect(
  file: File,
  accessToken: string,
): Promise<{ submission_id: string }> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${BACKEND_URL}/submissions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ detail: "Submission failed" }));
    throw new Error(error.detail || "Submission failed");
  }

  return (await response.json()) as { submission_id: string };
}
