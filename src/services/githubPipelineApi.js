import base from '../data/pipeline-data.json';

const REPO = "ongunakaycom/cloud-native-react-pipeline";
const GITHUB_API = `https://api.github.com/repos/${REPO}`;
const WORKFLOW_NAME = "Build, Scan & Publish to GHCR";
const POLL_INTERVAL_MS = 60000;

let lastRunIdForJobs = null;

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

function shortSha(sha) {
  return sha ? sha.slice(0, 7) : "";
}

function durationSeconds(startedAt, completedAt) {
  if (!startedAt || !completedAt) return 0;
  return Math.round((new Date(completedAt).getTime() - new Date(startedAt).getTime()) / 1000);
}

function formatDuration(seconds) {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

/**
 * Fetches live GitHub Actions telemetry with snapshot fallback.
 *
 * Returns { data, dataSource } where dataSource is "live" or "snapshot".
 * On 403/429 (rate-limited) or network error, falls back to pipeline-data.json.
 */
export async function fetchPipelineData() {
  // Always load the local snapshot as a safe base so no card ever
  // renders NaN or undefined for fields the GitHub API doesn't expose
  // (e.g. image.sizeMB, image.digest, security.trivy).
  let snapshot;
  try {
    const res = await fetch("/pipeline-data.json?t=" + Date.now(), {
      cache: "no-cache",
    });
    snapshot = await res.json();
  } catch (_) {
    snapshot = { ...base };
  }

  try {
    const runsData = await fetchJson(`${GITHUB_API}/actions/runs?per_page=15`);
    const runs = runsData.workflow_runs || [];
    const totalCount = runsData.total_count || runs.length;

    if (!runs.length) {
      return {
        data: { ...snapshot, dataSource: "snapshot", generatedAt: new Date().toISOString() },
        dataSource: "snapshot",
      };
    }

    // Prefer the deploy.yml workflow for the primary pipeline view.
    const deployRuns = runs.filter((r) => r.name === WORKFLOW_NAME);
    const latestRun = deployRuns[0] || runs[0];

    const completedRuns = runs.filter((r) => r.status === "completed");
    const successRuns = completedRuns.filter((r) => r.conclusion === "success");
    const failedRuns = completedRuns.filter((r) => r.conclusion === "failure");
    const successRate =
      completedRuns.length > 0
        ? Math.round((successRuns.length / completedRuns.length) * 100)
        : 0;

    const durations = completedRuns
      .filter((r) => r.run_started_at && r.updated_at)
      .map((r) => durationSeconds(r.run_started_at, r.updated_at));
    const avgDurationSeconds =
      durations.length > 0
        ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
        : 0;

    const latestDuration = durationSeconds(latestRun.run_started_at, latestRun.updated_at);

    const recentRuns = runs.slice(0, 10).map((r) => ({
      number: r.run_number,
      conclusion: r.conclusion || r.status || "unknown",
      shortSha: shortSha(r.head_sha),
      message: r.head_commit?.message || "",
      durationSeconds: r.run_started_at && r.updated_at
        ? durationSeconds(r.run_started_at, r.updated_at)
        : 0,
      completedAt: r.updated_at,
    }));

    // Fetch job steps for the latest run only when the run changes
    // (keeps us well under the 60 req/hr unauthenticated limit).
    let stages = snapshot.stages || [];
    if (latestRun.id !== lastRunIdForJobs) {
      try {
        const jobsData = await fetchJson(`${GITHUB_API}/actions/runs/${latestRun.id}/jobs`);
        const jobs = jobsData.jobs || [];
        const mainJob =
          jobs.find((j) => /build|scan|deploy/i.test(j.name)) || jobs[0];
        if (mainJob?.steps) {
          stages = mainJob.steps.map((step) => ({
            name: step.name,
            status: step.status,
            conclusion: step.conclusion,
            durationSeconds: durationSeconds(step.started_at, step.completed_at),
          }));
        }
        lastRunIdForJobs = latestRun.id;
      } catch (_) {
        stages = snapshot.stages || [];
      }
    }

    const headCommit = latestRun.head_commit || {};
    const author = headCommit.author?.login || headCommit.author?.name || "unknown";

    const data = {
      generatedAt: new Date().toISOString(),
      repository: REPO,
      branch: latestRun.head_branch || snapshot.branch || "main",
      image: snapshot.image || {
        name: `ghcr.io/${REPO}`,
        tag: "latest",
        sizeMB: 0,
        digest: "",
      },
      deployment: {
        provider: "Vercel",
        url: "https://docker-react-rosy.vercel.app",
        status: "ready",
        lastDeployedAt: latestRun.updated_at,
      },
      ci: {
        provider: "GitHub Actions",
        workflow: latestRun.name,
        status:
          latestRun.status === "completed"
            ? latestRun.conclusion || "success"
            : latestRun.status,
        runNumber: latestRun.run_number,
        runId: latestRun.id,
        durationSeconds: latestDuration,
        startedAt: latestRun.run_started_at || latestRun.created_at,
        completedAt: latestRun.updated_at,
      },
      lastCommit: {
        sha: latestRun.head_sha || "",
        shortSha: shortSha(latestRun.head_sha),
        message: headCommit.message || "",
        author,
        committedAt: headCommit.timestamp || latestRun.created_at,
      },
      stages,
      stats: {
        totalRuns: totalCount,
        successRuns: successRuns.length,
        failedRuns: failedRuns.length,
        successRate,
        avgDurationSeconds,
      },
      recentRuns,
      security: snapshot.security || {
        trivy: { critical: 0, high: 0, medium: 0, low: 0 },
        npmAudit: { critical: 0, high: 0, moderate: 0, low: 0 },
        nonRootUser: true,
        securityHeaders: [],
      },
      dataSource: "live",
    };

    return { data, dataSource: "live" };
  } catch (e) {
    // Network error or 403/429 rate limit → snapshot fallback
    return {
      data: { ...snapshot, dataSource: "snapshot", generatedAt: new Date().toISOString() },
      dataSource: "snapshot",
    };
  }
}

export { formatDuration, POLL_INTERVAL_MS };
