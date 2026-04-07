const axios = require("axios");
const cheerio = require("cheerio");

function normaliseUrl(raw) {
  try {
    const withProtocol = /^https?:\/\//i.test(raw) ? raw.trim() : `https://${raw.trim()}`;
    return new URL(withProtocol).toString();
  } catch {
    return null;
  }
}

function scoreFromIssueCount(issueCount) {
  return Math.max(0, 100 - issueCount * 8);
}

function statusFromIssueCount(issueCount) {
  if (issueCount === 0) return "Excellent";
  if (issueCount <= 2) return "Strong";
  if (issueCount <= 5) return "Needs work";
  return "Poor";
}

function lineClamp(value, limit = 140) {
  const text = String(value || "");
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}

function getMetaByName($, name) {
  return $(`meta[name="${name}"]`).attr("content") || "";
}

function getMetaByProperty($, property) {
  return $(`meta[property="${property}"]`).attr("content") || "";
}

function analyseHtml(html, url) {
  const $ = cheerio.load(html);
  const issues = [];

  const title = $("title").first().text().trim();
  const metaDescription = getMetaByName($, "description");
  const canonical = $('link[rel="canonical"]').attr("href") || "";
  const robots = getMetaByName($, "robots");
  const ogTitle = getMetaByProperty($, "og:title");
  const ogDescription = getMetaByProperty($, "og:description");
  const ogImage = getMetaByProperty($, "og:image");
  const twitterCard = getMetaByName($, "twitter:card");
  const twitterTitle = getMetaByName($, "twitter:title");
  const twitterDescription = getMetaByName($, "twitter:description");
  const h1s = $("h1").toArray().map(el => $(el).text().trim()).filter(Boolean);
  const htmlLang = $("html").attr("lang") || "";
  const viewport = getMetaByName($, "viewport");

  if (!title) issues.push("Missing title tag");
  else if (title.length < 20) issues.push(`Title too short (${title.length} chars)`);
  else if (title.length > 60) issues.push(`Title too long (${title.length} chars)`);

  if (!metaDescription) issues.push("Missing meta description");
  else if (metaDescription.length < 50) issues.push(`Meta description too short (${metaDescription.length} chars)`);
  else if (metaDescription.length > 160) issues.push(`Meta description too long (${metaDescription.length} chars)`);

  if (!canonical) issues.push("Missing canonical URL");
  if (robots.toLowerCase().includes("noindex")) issues.push("Page is noindexed");
  if (!ogTitle) issues.push("Missing og:title");
  if (!ogImage) issues.push("Missing og:image");
  if (!twitterCard) issues.push("Missing twitter:card");
  if (!viewport) issues.push("Missing viewport meta tag");
  if (!htmlLang) issues.push("Missing lang attribute");
  if (h1s.length === 0) issues.push("Missing H1");
  else if (h1s.length > 1) issues.push(`Multiple H1 tags (${h1s.length})`);

  const schemaScripts = $('script[type="application/ld+json"]').toArray();
  const schemaTypes = [];
  for (const script of schemaScripts) {
    const raw = $(script).html();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      const collectTypes = (node) => {
        if (Array.isArray(node)) {
          node.forEach(collectTypes);
          return;
        }
        if (node && typeof node === "object") {
          if (Array.isArray(node["@type"])) schemaTypes.push(...node["@type"]);
          else if (node["@type"]) schemaTypes.push(node["@type"]);
          if (Array.isArray(node["@graph"])) node["@graph"].forEach(collectTypes);
        }
      };
      collectTypes(parsed);
    } catch (_) {}
  }
  if (schemaScripts.length === 0) issues.push("No structured data (JSON LD) found");

  const checkRows = [
    ["Title tag", title || "Missing", title ? "Pass" : "Fail", title.length || 0, title ? "Present" : "Add a descriptive title tag"],
    ["Meta description", metaDescription || "Missing", metaDescription ? "Pass" : "Fail", metaDescription.length || 0, metaDescription ? "Present" : "Add a compelling description"],
    ["Canonical", canonical || "Missing", canonical ? "Pass" : "Fail", canonical.length || 0, canonical ? "Present" : "Add a canonical URL"],
    ["Robots", robots || "Not set", robots.toLowerCase().includes("noindex") ? "Warning" : "Pass", robots.length || 0, robots.toLowerCase().includes("noindex") ? "Check indexability" : "Looks fine"],
    ["Open Graph title", ogTitle || "Missing", ogTitle ? "Pass" : "Fail", ogTitle.length || 0, ogTitle ? "Present" : "Add og:title"],
    ["Open Graph image", ogImage || "Missing", ogImage ? "Pass" : "Fail", ogImage.length || 0, ogImage ? "Present" : "Add og:image"],
    ["Twitter card", twitterCard || "Missing", twitterCard ? "Pass" : "Fail", twitterCard.length || 0, twitterCard ? "Present" : "Add twitter:card"],
    ["Schema", schemaTypes.join(", ") || "Missing", schemaScripts.length ? "Pass" : "Fail", schemaTypes.join(", ").length || 0, schemaScripts.length ? "Present" : "Add JSON LD schema"],
    ["H1", h1s[0] || "Missing", h1s.length === 1 ? "Pass" : h1s.length === 0 ? "Fail" : "Warning", (h1s[0] || "").length, h1s.length === 1 ? "Single H1 found" : "Use one clear H1"],
    ["Viewport", viewport || "Missing", viewport ? "Pass" : "Fail", viewport.length || 0, viewport ? "Present" : "Add viewport meta"],
    ["HTML lang", htmlLang || "Missing", htmlLang ? "Pass" : "Fail", htmlLang.length || 0, htmlLang ? "Present" : "Add lang attribute"]
  ];

  const issueCount = issues.length;
  const score = scoreFromIssueCount(issueCount);

  return {
    url,
    title,
    titleLength: title.length,
    metaDescription,
    metaDescriptionLength: metaDescription.length,
    canonical,
    robots,
    ogTitle,
    ogDescription,
    ogImage,
    twitterCard,
    twitterTitle,
    twitterDescription,
    schemaCount: schemaScripts.length,
    schemaTypes: schemaTypes.join(", "),
    h1Count: h1s.length,
    h1Text: h1s[0] || "",
    viewport: viewport ? "yes" : "no",
    lang: htmlLang,
    issueCount,
    issues,
    score,
    status: statusFromIssueCount(issueCount),
    checks: checkRows.map(([name, value, status, length, recommendation]) => ({
      name,
      value: lineClamp(value, 180),
      status,
      length,
      recommendation
    }))
  };
}

async function analyseUrl(rawUrl) {
  const url = normaliseUrl(rawUrl);
  if (!url) {
    return { url: rawUrl, error: "Invalid URL", issueCount: 0, issues: [], checks: [], score: 0, status: "Invalid" };
  }

  try {
    const response = await axios.get(url, {
      timeout: 20000,
      maxRedirects: 5,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; MetaTagAuditBot/1.0; +https://example.com/bot)"
      }
    });

    return analyseHtml(response.data, url);
  } catch (error) {
    return {
      url,
      error: error.response ? `Request failed with status ${error.response.status}` : "Could not fetch the page",
      issueCount: 0,
      issues: [],
      checks: [],
      score: 0,
      status: "Fetch failed"
    };
  }
}

module.exports = { analyseUrl, normaliseUrl };
