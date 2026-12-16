import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import App from './App';

// Minimal GitHub Actions "workflow runs" response for the primary deploy workflow.
const githubRunsResponse = {
  total_count: 12,
  workflow_runs: [
    {
      id: 9001,
      name: "Build, Scan & Publish to GHCR",
      head_branch: "main",
      head_sha: "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0",
      run_number: 12,
      status: "completed",
      conclusion: "success",
      run_started_at: "2026-12-11T12:00:00Z",
      updated_at: "2026-12-11T12:02:34Z",
      created_at: "2026-12-11T12:00:00Z",
      head_commit: {
        message: "feat(ui): stream live GitHub Actions telemetry",
        author: { login: "ongunakaycom", name: "Ongun Akay" },
        timestamp: "2026-12-11T11:58:00Z",
      },
    },
    {
      id: 9000,
      name: "Build, Scan & Publish to GHCR",
      head_branch: "main",
      head_sha: "d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3",
      run_number: 11,
      status: "completed",
      conclusion: "failure",
      run_started_at: "2026-12-10T09:00:00Z",
      updated_at: "2026-12-10T09:01:10Z",
      created_at: "2026-12-10T09:00:00Z",
      head_commit: { message: "chore: cleanup", author: { login: "ongunakaycom" }, timestamp: "2026-12-10T08:58:00Z" },
    },
  ],
};

const githubJobsResponse = {
  jobs: [
    {
      name: "Build, Scan & Push",
      steps: [
        { name: "Set up job", status: "completed", conclusion: "success", started_at: "2026-12-11T12:00:00Z", completed_at: "2026-12-11T12:00:05Z" },
        { name: "Checkout", status: "completed", conclusion: "success", started_at: "2026-12-11T12:00:05Z", completed_at: "2026-12-11T12:00:06Z" },
        { name: "Trivy vulnerability scan", status: "completed", conclusion: "success", started_at: "2026-12-11T12:01:00Z", completed_at: "2026-12-11T12:01:05Z" },
        { name: "Push to GHCR", status: "completed", conclusion: "success", started_at: "2026-12-11T12:01:05Z", completed_at: "2026-12-11T12:01:07Z" },
      ],
    },
  ],
};

const snapshotResponse = {
  generatedAt: "2026-09-30T11:30:00Z",
  repository: "ongunakaycom/cloud-native-react-pipeline",
  branch: "main",
  image: { name: "ghcr.io/ongunakaycom/cloud-native-react-pipeline", tag: "latest", sizeMB: 52.3, digest: "sha256:64a51d947a9ecf24036edf00e1fdfe922fe05386003a8ec6ce4b927c72c43569" },
  deployment: { provider: "Vercel", url: "https://docker-react-rosy.vercel.app", status: "ready", lastDeployedAt: "2026-09-30T11:27:15Z" },
  ci: { provider: "GitHub Actions", workflow: "Build, Scan & Publish to GHCR", status: "success", runNumber: 4, runId: 1234567890, durationSeconds: 154, startedAt: "2026-09-30T11:24:28Z", completedAt: "2026-09-30T11:27:02Z" },
  lastCommit: { sha: "7c97bd732dc2f73a9454ead087f6ee985a677424", shortSha: "7c97bd7", message: "Update README.MD", author: "ongunakaycom", committedAt: "2026-09-30T11:22:10Z" },
  stages: [
    { name: "Set up job", status: "completed", conclusion: "success", durationSeconds: 5 },
    { name: "Checkout", status: "completed", conclusion: "success", durationSeconds: 1 },
    { name: "Build and load locally", status: "completed", conclusion: "success", durationSeconds: 38 },
    { name: "Trivy vulnerability scan", status: "completed", conclusion: "success", durationSeconds: 5 },
    { name: "Push to GHCR", status: "completed", conclusion: "success", durationSeconds: 2 },
  ],
  stats: { totalRuns: 4, successRuns: 4, failedRuns: 0, successRate: 100, avgDurationSeconds: 154 },
  recentRuns: [
    { number: 4, conclusion: "success", shortSha: "7c97bd7", message: "Update README.MD", durationSeconds: 154, completedAt: "2026-09-30T11:27:02Z" },
    { number: 3, conclusion: "success", shortSha: "f23f0f0", message: "ci: switch to GHCR publish", durationSeconds: 147, completedAt: "2026-09-30T11:15:00Z" },
  ],
  security: { trivy: { critical: 0, high: 0, medium: 2, low: 8 }, npmAudit: { critical: 0, high: 0, moderate: 0, low: 0 }, nonRootUser: true, securityHeaders: ["CSP", "HSTS"] },
};

function mockFetch(githubOk = true) {
  global.fetch = vi.fn(async (url) => {
    const u = String(url);
    if (u.includes("/pipeline-data.json")) {
      return { ok: true, status: 200, json: async () => snapshotResponse };
    }
    if (u.includes("api.github.com/repos/ongunakaycom/cloud-native-react-pipeline/actions/runs")) {
      if (!githubOk) {
        return { ok: false, status: 403, json: async () => ({ message: "API rate limit exceeded" }) };
      }
      return { ok: true, status: 200, json: async () => githubRunsResponse };
    }
    if (u.includes("/actions/runs/") && u.includes("/jobs")) {
      return { ok: true, status: 200, json: async () => githubJobsResponse };
    }
    return { ok: false, status: 404, json: async () => ({ message: "not found" }) };
  });
}

beforeEach(() => {
  global.fetch = undefined;
});

afterEach(() => {
  global.fetch = undefined;
});

describe('App', () => {
  it('renders the dashboard loading state', () => {
    render(<App />);
    const loadingText = screen.getByText(/Loading pipeline data/i);
    expect(loadingText).toBeInTheDocument();
  });

  it('fetches live GitHub Actions telemetry and renders live badge', async () => {
    mockFetch(true);
    render(<App />);

    // Loading first
    expect(screen.getByText(/Loading pipeline data/i)).toBeInTheDocument();

    await waitFor(() => expect(screen.getByText(/● LIVE · GITHUB API/i)).toBeInTheDocument());

    // Live data reflected in UI
    expect(screen.getByText(/1 successful/i)).toBeInTheDocument(); // one successful completed run
    expect(screen.getByText(/1 failed/i)).toBeInTheDocument();
    expect(screen.getByText("50")).toBeInTheDocument(); // 1 of 2 completed = 50% (stat-value direct text "50")
    expect(screen.getByText('by ongunakaycom')).toBeInTheDocument(); // author (unique composite)
    expect(screen.getAllByText(/a1b2c3d/).length).toBeGreaterThan(0); // shortSha renders
  });

  it('falls back to snapshot and renders SNAPSHOT badge on 403 rate limit', async () => {
    mockFetch(false);
    render(<App />);

    await waitFor(() => expect(screen.getByText(/● SNAPSHOT/i)).toBeInTheDocument());

    // Snapshot data still renders (no NaN/undefined)
    expect(screen.getByText(/4 successful/i)).toBeInTheDocument();
    expect(screen.getByText(/0 failed/i)).toBeInTheDocument();
    expect(screen.getByText(/100/)).toBeInTheDocument(); // 100% success rate (textContent "100 %")
    expect(screen.getByText('by ongunakaycom')).toBeInTheDocument(); // author (unique composite)
    expect(screen.getAllByText(/7c97bd7/).length).toBeGreaterThan(0); // shortSha renders from snapshot
    expect(screen.getAllByText(/Update README.MD/).length).toBeGreaterThan(0); // commit message renders
  });
});
