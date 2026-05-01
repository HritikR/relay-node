export default async function handler(req, res) {
  const { url, headers: headersParam } = req.query;

  if (!url) {
    return res.status(400).json({ error: "Missing 'url'" });
  }

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET,POST,PUT,DELETE,OPTIONS",
    );
    res.setHeader("Access-Control-Allow-Headers", "*");
    return res.status(204).end();
  }

  let customHeaders = {};

  // Parse headers safely
  if (headersParam) {
    try {
      customHeaders = JSON.parse(headersParam);
    } catch {
      return res.status(400).json({ error: "Invalid headers JSON" });
    }
  }

  try {
    const response = await fetch(url, {
      method: req.method,
      headers: {
        ...customHeaders,
        host: new URL(url).host,
      },
      body:
        req.method !== "GET" && req.method !== "HEAD" ? req.body : undefined,
      keepalive: true,
    });

    // Copy response headers safely
    const excludedHeaders = [
      "content-encoding",
      "transfer-encoding",
      "connection",
      "host",
      "keep-alive",
    ];

    response.headers.forEach((value, key) => {
      if (!excludedHeaders.includes(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    });

    res.setHeader("Access-Control-Allow-Origin", "*");

    const buffer = Buffer.from(await response.arrayBuffer());
    res.status(response.status).send(buffer);
  } catch (err) {
    res.status(500).json({
      error: "Relay failed",
      message: err.message,
    });
  }
}
