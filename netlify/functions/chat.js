export default async (req, context) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  try {
    const { messages } = await req.json();
    const apiKey = process.env.DEEPSEEK_API_KEY; // Clave guardada en Netlify
    if (!apiKey) return new Response(JSON.stringify({ error: "No API Key" }), { status: 500 });

    const response = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
      body: JSON.stringify({ model: "deepseek-chat", messages })
    });
    const data = await response.json();
    return new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (error) {
    return new Response(JSON.stringify({ error: "Server error" }), { status: 500 });
  }
};