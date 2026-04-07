const XLSX = require("xlsx");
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
    const rows = results.map(item => ({
      URL: item.url,
      Status: item.status,
      Score: item.score,
      "Issue Count": item.issueCount || 0,
      Issues: (item.issues || []).join("; "),
      Title: item.title || "",
      "Title Length": item.titleLength || 0,
      "Meta Description": item.metaDescription || "",
      "Meta Description Length": item.metaDescriptionLength || 0,
      Canonical: item.canonical || "",
      Robots: item.robots || "",
      "OG Title": item.ogTitle || "",
      "OG Description": item.ogDescription || "",
      "OG Image": item.ogImage || "",
      "Twitter Card": item.twitterCard || "",
      "Schema Count": item.schemaCount || 0,
      "Schema Types": item.schemaTypes || "",
      "H1 Count": item.h1Count || 0,
      "H1 Text": item.h1Text || "",
      Viewport: item.viewport || "",
      Lang: item.lang || "",
      Error: item.error || ""
    }));

    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(workbook, sheet, "Meta Audit");
    const buffer = XLSX.write(workbook, { bookType: "xlsx", type: "buffer" });

    return {
      statusCode: 200,
      isBase64Encoded: true,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="meta-audit.xlsx"'
      },
      body: buffer.toString("base64")
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Could not generate the Excel file." })
    };
  }
};
