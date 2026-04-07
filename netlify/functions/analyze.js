const { analyseUrl } = require("./_shared");

exports.handler = async function(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const rawInput = String(body.urls || "");
    const urls = rawInput
      .split(/\r?\n|,/) 
      .map(item => item.trim())
      .filter(Boolean)
      .slice(0, 25);

    if (!urls.length) {
      return { statusCode: 400, body: JSON.stringify({ error: "Please enter at least one URL." }) };
    }

    const results = await Promise.all(urls.map(analyseUrl));

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        analysedAt: new Date().toISOString(),
        total: results.length,
        results
      })
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Something went wrong while analysing the URLs." })
    };
  }
};
