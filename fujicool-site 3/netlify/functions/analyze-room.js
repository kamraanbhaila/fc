// Proxies the AI room-size-guess call to Anthropic's API.
//
// The artifact version called api.anthropic.com directly from the browser —
// that only works inside Claude.ai's own artifact sandbox, which injects
// the request without a key. A real website can't do that: the key would
// be exposed in client-side JS, and the API isn't set up for unauthenticated
// direct-from-browser calls. So the API key lives here as a server-side
// environment variable, and the browser calls this function instead.
//
// Set ANTHROPIC_API_KEY in Netlify's site settings (Site configuration >
// Environment variables) — get a key from console.anthropic.com.

const PROMPT =
  "You're glancing at a photo of a room for an air conditioner sizing app. This will be clearly labeled to the user as a rough, likely-inaccurate AI guess that they can correct, so give your best-effort estimate anyway rather than declining. Using visual cues (furniture scale, typical doorway width ~3ft, typical ceiling height ~9-10ft, perspective), guess the room's approximate floor area in square feet as a single integer. Also write one short, plain, non-technical sentence describing the room type and how spacious it feels. Respond with ONLY raw JSON, no markdown fences, no other text, in exactly this shape: {\"estimatedSqft\": 140, \"note\": \"one short sentence here\"}";

export default async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error("ANTHROPIC_API_KEY is not set in this site's environment variables.");
    return new Response("Server not configured", { status: 500 });
  }

  try {
    const { base64 } = await req.json();
    if (!base64) return new Response("Missing image data", { status: 400 });

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        // Real API model string — different from the special alias used
        // inside Claude.ai artifacts. Swap this if Anthropic ships a newer
        // Sonnet you'd rather use; check console.anthropic.com for current names.
        model: "claude-sonnet-5",
        max_tokens: 1000,
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: "image/jpeg", data: base64 } },
              { type: "text", text: PROMPT },
            ],
          },
        ],
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      console.error("Anthropic API error:", data);
      return new Response("Upstream error", { status: 502 });
    }
    return Response.json(data);
  } catch (err) {
    console.error("analyze-room function error:", err);
    return new Response("Internal error", { status: 500 });
  }
};

export const config = { path: "/api/analyze-room" };
