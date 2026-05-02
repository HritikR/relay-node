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

    const contentType = response.headers.get("content-type") || "";

    if (url.endsWith(".m3u8")) {
      res.setHeader(
        "Cache-Control",
        "public, max-age=5, s-maxage=5, stale-while-revalidate=30"
      );
    } else {
      res.setHeader(
        "Cache-Control",
        "public, max-age=31536000, immutable"
      );
    }

    if (
      contentType.includes("application/vnd.apple.mpegurl") ||
      url.endsWith(".m3u8")
    ) {
      const text = await response.text();

      const base = new URL(url);

      // strip filename (index.m3u8 → directory)
      base.pathname = base.pathname.substring(
        0,
        base.pathname.lastIndexOf("/") + 1,
      );

      const rewritten = text
        .split("\n")
        .map((line) => {
          const trimmed = line.trim();

          // keep comments (#EXT...)
          if (!trimmed || trimmed.startsWith("#")) return line;

          // convert to absolute URL
          return new URL(trimmed, base).href;
        })
        .join("\n");

      res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
      res.setHeader("Access-Control-Allow-Origin", "*");

      return res.status(200).send(rewritten);
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    res.status(response.status).send(buffer);
  } catch (err) {
    res.status(500).json({
      error: "Relay failed",
      message: err.message,
    });
  }
}
