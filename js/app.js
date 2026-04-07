const urlsInput = document.getElementById("urls");
const analyseBtn = document.getElementById("analyseBtn");
const downloadBtn = document.getElementById("downloadBtn");
const statusEl = document.getElementById("status");
const overviewEl = document.getElementById("overview");
const overviewEmptyEl = document.getElementById("overviewEmpty");
const resultsEl = document.getElementById("results");
const resultsEmptyEl = document.getElementById("resultsEmpty");
const resultTemplate = document.getElementById("resultCardTemplate");

let latestInput = "";

function setStatus(text) {
  statusEl.textContent = text || "";
}

function scoreClass(score) {
  if (score >= 80) return "good";
  if (score >= 55) return "warn";
  return "bad";
}

function metricCard(label, value) {
  return `
    <div class="metric-card">
      <div class="metric-card__label">${label}</div>
      <div class="metric-card__value">${value}</div>
    </div>
  `;
}

function renderOverview(payload) {
  const results = payload.results || [];
  const successful = results.filter(item => !item.error);
  const averageScore = successful.length
    ? Math.round(successful.reduce((sum, item) => sum + (item.score || 0), 0) / successful.length)
    : 0;
  const totalIssues = successful.reduce((sum, item) => sum + (item.issueCount || 0), 0);

  overviewEl.innerHTML = [
    metricCard("URLs analysed", payload.total || 0),
    metricCard("Average score", `${averageScore}/100`),
    metricCard("Issues found", totalIssues),
    metricCard("Successful fetches", successful.length)
  ].join("");

  overviewEmptyEl.classList.add("hidden");
  overviewEl.classList.remove("hidden");
}

function renderResults(payload) {
  resultsEl.innerHTML = "";

  if (!payload.results || !payload.results.length) {
    resultsEmptyEl.classList.remove("hidden");
    return;
  }

  resultsEmptyEl.classList.add("hidden");

  payload.results.forEach(item => {
    const node = resultTemplate.content.cloneNode(true);
    const urlEl = node.querySelector(".result-card__url");
    const scoreBadge = node.querySelector(".score-badge");
    const statsEl = node.querySelector(".result-stats");
    const issuesEl = node.querySelector(".issues-list");
    const tbody = node.querySelector("tbody");

    urlEl.href = item.url;
    urlEl.textContent = item.url;

    scoreBadge.className = `score-badge ${scoreClass(item.score || 0)}`;
    scoreBadge.textContent = `${item.score || 0}/100 · ${item.status || "Unknown"}`;

    const issueClass = (item.issueCount || 0) === 0 ? "good" : (item.issueCount || 0) <= 3 ? "warn" : "bad";
    statsEl.innerHTML = `
      <span class="pill ${issueClass}">${item.issueCount || 0} issues</span>
      <span class="pill">Title ${item.titleLength || 0}</span>
      <span class="pill">Description ${item.metaDescriptionLength || 0}</span>
      <span class="pill">Schema ${item.schemaCount || 0}</span>
      <span class="pill">H1 ${item.h1Count || 0}</span>
    `;

    const issues = item.error ? [item.error] : (item.issues || []);
    issuesEl.innerHTML = issues.length
      ? issues.map(issue => `<li>${issue}</li>`).join("")
      : "<li>No issues found.</li>";

    if (item.error) {
      tbody.innerHTML = `<tr><td colspan="5">${item.error}</td></tr>`;
    } else {
      tbody.innerHTML = (item.checks || []).map(check => `
        <tr>
          <td>${check.name}</td>
          <td>${check.value || ""}</td>
          <td><span class="badge ${String(check.status).toLowerCase()}">${check.status}</span></td>
          <td>${check.length || 0}</td>
          <td>${check.recommendation || ""}</td>
        </tr>
      `).join("");
    }

    resultsEl.appendChild(node);
  });
}

async function analyseUrls() {
  const value = urlsInput.value.trim();
  latestInput = value;

  if (!value) {
    setStatus("Please enter at least one URL.");
    return;
  }

  analyseBtn.disabled = true;
  downloadBtn.disabled = true;
  setStatus("Running analysis...");

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ urls: value })
    });

    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.error || "Analysis failed.");
    }

    renderOverview(payload);
    renderResults(payload);
    downloadBtn.disabled = false;
    setStatus(`Finished. ${payload.total} URL${payload.total === 1 ? "" : "s"} analysed.`);
  } catch (error) {
    setStatus(error.message || "Something went wrong.");
  } finally {
    analyseBtn.disabled = false;
  }
}

async function downloadExcel() {
  if (!latestInput) return;

  downloadBtn.disabled = true;
  setStatus("Generating Excel file...");

  try {
    const response = await fetch("/api/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ urls: latestInput })
    });

    if (!response.ok) {
      const payload = await response.json();
      throw new Error(payload.error || "Export failed.");
    }

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = "meta-audit.xlsx";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
    setStatus("Excel report downloaded.");
  } catch (error) {
    setStatus(error.message || "Could not download the Excel file.");
  } finally {
    downloadBtn.disabled = false;
  }
}

analyseBtn.addEventListener("click", analyseUrls);
downloadBtn.addEventListener("click", downloadExcel);

urlsInput.value = "https://example.com";
