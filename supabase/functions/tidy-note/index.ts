// Supabase Edge Function: rewrite a note's points with Claude and pull out action items.
// Deploy:  supabase secrets set ANTHROPIC_API_KEY=...   then   supabase functions deploy tidy-note
// The Anthropic key lives only here, as a function secret; it never reaches the browser.
import Anthropic from "npm:@anthropic-ai/sdk"
import { createClient } from "npm:@supabase/supabase-js@2"

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } })

const MAX_POINTS = 60
const MAX_CHARS = 12_000

const SYSTEM = `You tidy up a person's work-log notes. They jot down quick bullet points about what they did on a project today; you make them clear and easy to scan later, for example in a quarterly review.

Rewrite the points:
- Keep every fact, name, number, ticket id and link. Never add work, outcomes or details that are not in the input.
- Make each point one clear, self-contained statement, ideally starting with a past-tense verb ("Fixed", "Reviewed", "Agreed").
- Fix spelling and grammar, expand obvious shorthand, and drop filler words.
- Split a point that mixes unrelated things; merge points that repeat each other. Order them logically (context first, then what was done, then results).
- Keep the user's language. Keep points short: one line each where possible.
- If a point is already clear, return it unchanged.

Then list action items: things that still need doing, which the notes state or clearly imply (follow-ups, pending reviews, "need to", "waiting on", "TODO", "next", promises to someone). Write each as a short imperative ("Send the revised estimate to Priya"), with the person or deadline if mentioned. Do not invent tasks; return an empty list when there are none. Work that is already done is not an action item.`

const SCHEMA = {
  type: "object",
  properties: {
    points: { type: "array", items: { type: "string" }, description: "The rewritten points, in order" },
    actions: { type: "array", items: { type: "string" }, description: "Open action items found in the points" },
  },
  required: ["points", "actions"],
  additionalProperties: false,
}

const anthropic = new Anthropic() // reads ANTHROPIC_API_KEY

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405)

  // Only signed-in users: the anon key alone is also a valid JWT, so check for a real user.
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  })
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return json({ error: "Sign in to tidy points" }, 401)

  let body: { project?: unknown; points?: unknown }
  try {
    body = await req.json()
  } catch {
    return json({ error: "Invalid JSON" }, 400)
  }
  const points = Array.isArray(body.points) ? body.points.filter((p): p is string => typeof p === "string" && p.trim() !== "") : []
  const project = typeof body.project === "string" ? body.project.slice(0, 200) : ""
  if (!points.length) return json({ error: "No points to tidy" }, 400)
  if (points.length > MAX_POINTS || points.join("\n").length > MAX_CHARS) return json({ error: "That note is too long to tidy" }, 413)

  const input = `Project: ${project || "(untitled)"}\n\nPoints:\n${points.map((p) => `- ${p}`).join("\n")}`

  try {
    const response = await anthropic.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: "user", content: input }],
    })

    if (response.stop_reason === "refusal") return json({ error: "Claude declined to rewrite this note" }, 422)
    if (response.stop_reason === "max_tokens") return json({ error: "That note is too long to tidy" }, 413)
    const text = response.content.find((b) => b.type === "text")
    if (!text || text.type !== "text") return json({ error: "Empty response" }, 502)
    const out = JSON.parse(text.text) as { points: string[]; actions: string[] }
    return json({ points: out.points, actions: out.actions })
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: "Claude is busy, try again in a minute" }, 429)
    if (err instanceof Anthropic.AuthenticationError) return json({ error: "The server's Anthropic key is missing or invalid" }, 500)
    if (err instanceof Anthropic.APIError) return json({ error: `Claude API error ${err.status}` }, 502)
    return json({ error: "Could not tidy points" }, 500)
  }
})
