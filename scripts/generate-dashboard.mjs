#!/usr/bin/env node
/**
 * Generates theme-aware GitHub profile dashboard SVGs from live GitHub data.
 *
 * Outputs (in assets/):
 *   hero-light.svg, hero-dark.svg
 *   dashboard-light.svg, dashboard-dark.svg
 *
 * Usage:
 *   GITHUB_TOKEN=$(gh auth token) node scripts/generate-dashboard.mjs
 *
 * Env overrides:
 *   PROFILE_LOGIN  GitHub login to visualise (default: superchung396)
 *   GITHUB_TOKEN   Token with public profile read access (required)
 */

import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const LOGIN = process.env.PROFILE_LOGIN || "superchung396";
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;

if (!TOKEN) {
  console.error("Missing GITHUB_TOKEN (or GH_TOKEN). Set it before running this script.");
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Personal profile content (sourced from the portfolio resume)
// ---------------------------------------------------------------------------
const PERSON = {
  name: "Aaron Chung",
  title: "Staff Software Engineer",
  handle: `@${LOGIN}`,
  heroTagline: "10+ years turning complex systems into products used by millions.",
  heroPills: ["AI PLATFORMS", "REAL-TIME DATA", "FULL-STACK", "SYSTEMS AT SCALE"],
  skillGroups: [
    { label: "LANGUAGES", count: 10 },
    { label: "BACKEND", count: 10 },
    { label: "FRONTEND", count: 9 },
    { label: "DATA", count: 9 },
    { label: "CLOUD", count: 9 },
    { label: "PROTOCOLS", count: 4 },
  ],
};

// Friendly descriptions for repositories without a GitHub description.
const REPO_BLURBS = {
  Portfolio:
    "Animated, data-driven portfolio built with React, TypeScript, Vite, Tailwind CSS, Framer Motion and D3.",
  "tradecore-paper-trading":
    "Paper-trading platform: Java, Spring Boot, Go, FastAPI, React, TypeScript, Kafka, PostgreSQL, Redis.",
};

// ---------------------------------------------------------------------------
// Theme palettes: GitHub Primer light + GitHub dark
// ---------------------------------------------------------------------------
const THEMES = {
  dark: {
    mode: "dark",
    canvas0: "#0d1117",
    canvas1: "#0d1117",
    canvas2: "#010409",
    heroFade: "#0d1117",
    dots: "#30363d",
    dotsOpacity: "0.55",
    glowA: "#2da44e",
    glowAOpacity: "0.20",
    glowB: "#8250df",
    glowBOpacity: "0.18",
    border0: "#2f7d4a",
    border1: "#30363d",
    border2: "#6e40c9",
    arcStroke: "#21262d",
    lineFaint: "#161b22",
    lineSubtle: "#21262d",
    lineStrong: "#30363d",
    panel0: "#161b22",
    panel1: "#12181f",
    panelStroke: "#30363d",
    spot0: "#161b22",
    spot1: "#101720",
    spotStroke: "#30363d",
    track: "#21262d",
    barTop: "#39d353",
    barBottom: "#1f6feb",
    barEmpty: "#21262d",
    scan: "#39d353",
    scanOpacity: "0.20",
    pillGoodFill: "#12261e",
    pillGoodStroke: "#2ea043",
    pillGoodText: "#7ee787",
    pillFill: "#161b22",
    pillStroke: "#30363d",
    pillText: "#c9d1d9",
    textStrong: "#e6edf3",
    textBody: "#c9d1d9",
    textSecondary: "#8b949e",
    textMuted: "#7d8590",
    textFaint: "#6e7681",
    footerText: "#6e7681",
    green: "#3fb950",
    greenBright: "#7ee787",
    greenDeep: "#238636",
    blue: "#58a6ff",
    purple: "#bc8cff",
    yellow: "#e3b341",
    pink: "#f778ba",
    cyan: "#39c5cf",
    grad0: "#3fb950",
    grad1: "#58a6ff",
    grad2: "#bc8cff",
    name0: "#ffffff",
    name1: "#d2f8d8",
    name2: "#7ee787",
    hub0: "#12372a",
    hub1: "#0d2235",
    hub2: "#0d1117",
    hubGlow: "#39d353",
    hubGlowOpacity: "0.06",
    hubInnerStroke: "#22435c",
    donutRingStroke: "#30363d",
    heat: ["#0d1117", "#0e4429", "#006d32", "#26a641", "#39d353"],
    heatEmptyStroke: "#21262d",
    pointStroke: "#0d1117",
    iconTileText: "#0d1117",
    star: "#e3b341",
    radarFillTopOpacity: "0.38",
    radarFillBottomOpacity: "0.10",
    nodeColors: ["#3fb950", "#58a6ff", "#bc8cff", "#e3b341", "#f778ba", "#39c5cf"],
  },
  light: {
    mode: "light",
    canvas0: "#f6f8fa",
    canvas1: "#ffffff",
    canvas2: "#eef6ff",
    heroFade: "#ffffff",
    dots: "#d0d7de",
    dotsOpacity: "0.65",
    glowA: "#2da44e",
    glowAOpacity: "0.11",
    glowB: "#8250df",
    glowBOpacity: "0.08",
    border0: "#8ddb8c",
    border1: "#d0d7de",
    border2: "#d8b9ff",
    arcStroke: "#d8dee4",
    lineFaint: "#eaeef2",
    lineSubtle: "#eaeef2",
    lineStrong: "#d0d7de",
    panel0: "#ffffff",
    panel1: "#fbfcfe",
    panelStroke: "#d0d7de",
    spot0: "#ffffff",
    spot1: "#f6f8fa",
    spotStroke: "#d0d7de",
    track: "#eaeef2",
    barTop: "#2da44e",
    barBottom: "#0969da",
    barEmpty: "#eaeef2",
    scan: "#2da44e",
    scanOpacity: "0.14",
    pillGoodFill: "#dafbe1",
    pillGoodStroke: "#4ac26b",
    pillGoodText: "#116329",
    pillFill: "#f6f8fa",
    pillStroke: "#d0d7de",
    pillText: "#424a53",
    textStrong: "#1f2328",
    textBody: "#424a53",
    textSecondary: "#57606a",
    textMuted: "#6e7781",
    textFaint: "#8c959f",
    footerText: "#6e7781",
    green: "#1a7f37",
    greenBright: "#116329",
    greenDeep: "#2da44e",
    blue: "#0969da",
    purple: "#8250df",
    yellow: "#9a6700",
    pink: "#bf3989",
    cyan: "#1b7c83",
    grad0: "#1a7f37",
    grad1: "#0969da",
    grad2: "#8250df",
    name0: "#1f2328",
    name1: "#0a3069",
    name2: "#0969da",
    hub0: "#dafbe1",
    hub1: "#ddf4ff",
    hub2: "#ffffff",
    hubGlow: "#2da44e",
    hubGlowOpacity: "0.09",
    hubInnerStroke: "#b6e3ff",
    donutRingStroke: "#d0d7de",
    heat: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
    heatEmptyStroke: "#d8dee4",
    pointStroke: "#ffffff",
    iconTileText: "#ffffff",
    star: "#9a6700",
    radarFillTopOpacity: "0.24",
    radarFillBottomOpacity: "0.10",
    nodeColors: ["#1a7f37", "#0969da", "#8250df", "#9a6700", "#bf3989", "#1b7c83"],
  },
};

const THEME_ORDER = ["light", "dark"];

const LANGUAGE_COLORS = {
  dark: {
    TypeScript: "#58a6ff",
    JavaScript: "#e3b341",
    Python: "#39c5cf",
    Go: "#79c0ff",
    Java: "#ffa657",
    Ruby: "#ff7b72",
    "C#": "#a5d6ff",
    "C++": "#f778ba",
    C: "#8b949e",
    CSS: "#bc8cff",
    SCSS: "#f778ba",
    HTML: "#ffa657",
    Shell: "#3fb950",
    Swift: "#ffa657",
    Kotlin: "#bc8cff",
    Rust: "#ff7b72",
    PHP: "#79c0ff",
    Vue: "#3fb950",
    Svelte: "#ffa657",
    Dockerfile: "#58a6ff",
    Other: "#8b949e",
  },
  light: {
    TypeScript: "#0969da",
    JavaScript: "#9a6700",
    Python: "#1b7c83",
    Go: "#0550ae",
    Java: "#bc4c00",
    Ruby: "#cf222e",
    "C#": "#0550ae",
    "C++": "#bf3989",
    C: "#6e7781",
    CSS: "#8250df",
    SCSS: "#bf3989",
    HTML: "#bc4c00",
    Shell: "#1a7f37",
    Swift: "#bc4c00",
    Kotlin: "#8250df",
    Rust: "#cf222e",
    PHP: "#0550ae",
    Vue: "#1a7f37",
    Svelte: "#bc4c00",
    Dockerfile: "#0969da",
    Other: "#6e7781",
  },
};

function languageColor(name, T) {
  return (LANGUAGE_COLORS[T.mode] && LANGUAGE_COLORS[T.mode][name]) || T.textSecondary;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// GitHub's system font stack, used so the SVGs match GitHub's own UI typography.
const FONT_STACK = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif";
const MONO_STACK = "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const esc = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const nf = new Intl.NumberFormat("en-US");
const fmt = (n) => nf.format(Number(n) || 0);
const r2 = (n) => Math.round(n * 100) / 100;

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(1)} GB`;
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 1_000)} KB`;
  return `${bytes} B`;
}

function formatPercent(fraction) {
  const pct = fraction * 100;
  if (pct === 0) return "0%";
  if (pct < 0.1) return "<0.1%";
  if (pct < 10) return `${pct.toFixed(1)}%`;
  return `${Math.round(pct)}%`;
}

function formatDateUTC(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

function isoDay(date) {
  return date.toISOString().slice(0, 10);
}

function wrapWords(text, maxChars, maxLines = 2) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;
  const clipped = lines.slice(0, maxLines);
  const last = clipped[maxLines - 1];
  clipped[maxLines - 1] = `${last.slice(0, Math.max(0, maxChars - 1)).replace(/\s+\S*$/, "")}…`;
  return clipped;
}

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------
const QUERY = `
  query Dashboard($login: String!) {
    user(login: $login) {
      login
      name
      bio
      createdAt
      followers { totalCount }
      following { totalCount }
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              weekday
            }
          }
        }
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalPullRequestReviewContributions
        restrictedContributionsCount
      }
      repositories(
        first: 100
        ownerAffiliations: OWNER
        privacy: PUBLIC
        isFork: false
        orderBy: { field: PUSHED_AT, direction: DESC }
      ) {
        totalCount
        nodes {
          name
          description
          url
          stargazerCount
          forkCount
          pushedAt
          createdAt
          primaryLanguage { name }
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node { name }
            }
          }
        }
      }
    }
  }
`;

async function fetchDashboardData() {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `bearer ${TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": `${LOGIN}-profile-dashboard`,
    },
    body: JSON.stringify({ query: QUERY, variables: { login: LOGIN } }),
  });

  if (!response.ok) {
    throw new Error(`GitHub GraphQL request failed (${response.status}): ${await response.text()}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${payload.errors.map((e) => e.message).join("; ")}`);
  }

  const user = payload.data?.user;
  if (!user) throw new Error(`GitHub user "${LOGIN}" was not found.`);

  const calendar = user.contributionsCollection.contributionCalendar;
  const weeks = calendar.weeks;
  const days = weeks.flatMap((week) => week.contributionDays).sort((a, b) => a.date.localeCompare(b.date));
  const totalContributions = calendar.totalContributions;

  // Monthly cadence for the 12 calendar months ending with the latest day.
  const lastDay = days[days.length - 1];
  const lastDate = new Date(`${lastDay.date}T00:00:00Z`);
  const months = [];
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(lastDate.getUTCFullYear(), lastDate.getUTCMonth() - i, 1));
    months.push({ key: isoDay(d).slice(0, 7), label: MONTHS[d.getUTCMonth()] });
  }
  const monthly = Object.fromEntries(months.map((m) => [m.key, 0]));
  for (const day of days) {
    const key = day.date.slice(0, 7);
    if (key in monthly) monthly[key] += day.contributionCount;
  }
  const monthlyValues = months.map((m) => ({ ...m, value: monthly[m.key] }));

  // Streak + activity calculations.
  const activeDays = days.filter((d) => d.contributionCount > 0);
  const activeMap = new Map(days.map((d) => [d.date, d.contributionCount]));
  const peakDay = activeDays.reduce((best, d) => (d.contributionCount > (best?.contributionCount || 0) ? d : best), null);

  let longestStreak = 0;
  let run = 0;
  let previous = null;
  for (const day of days) {
    if (day.contributionCount > 0) {
      if (previous && (new Date(`${day.date}T00:00:00Z`) - new Date(`${previous.date}T00:00:00Z`)) / 86400000 === 1) {
        run += 1;
      } else {
        run = 1;
      }
      longestStreak = Math.max(longestStreak, run);
      previous = day;
    } else {
      run = 0;
      previous = null;
    }
  }

  let currentStreak = 0;
  const lastKey = lastDay.date;
  let cursor = new Date(`${lastKey}T00:00:00Z`);
  if (!activeMap.get(lastKey)) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (activeMap.get(isoDay(cursor))) {
    currentStreak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  // Aggregate languages across all public, non-fork repositories.
  const languageMap = new Map();
  for (const repo of user.repositories.nodes) {
    for (const edge of repo.languages.edges) {
      const name = edge.node.name;
      if (!languageMap.has(name)) languageMap.set(name, { name, bytes: 0 });
      languageMap.get(name).bytes += edge.size;
    }
  }
  const allLanguages = [...languageMap.values()].sort((a, b) => b.bytes - a.bytes);
  const totalBytes = allLanguages.reduce((sum, l) => sum + l.bytes, 0);
  const languages = allLanguages.slice(0, 5).map((l) => ({ ...l, fraction: totalBytes ? l.bytes / totalBytes : 0 }));
  if (allLanguages.length > 5) {
    const rest = allLanguages.slice(5);
    const bytes = rest.reduce((sum, l) => sum + l.bytes, 0);
    languages.push({ name: "Other", bytes, fraction: totalBytes ? bytes / totalBytes : 0 });
  }

  const repos = user.repositories.nodes;
  const totalStars = repos.reduce((sum, r) => sum + r.stargazerCount, 0);
  const totalForks = repos.reduce((sum, r) => sum + r.forkCount, 0);
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const reposThisYear = repos.filter((r) => new Date(r.createdAt).getUTCFullYear() === currentYear).length;
  // Repositories are ordered by PUSHED_AT DESC. Exclude the self-titled profile repo so the newest project gets the spotlight.
  const projectRepos = repos.filter((r) => r.name.toLowerCase() !== LOGIN.toLowerCase());
  const spotlight = projectRepos[0] || repos[0] || null;

  let spotlightLanguages = [];
  if (spotlight) {
    const sum = spotlight.languages.edges.reduce((acc, e) => acc + e.size, 0);
    spotlightLanguages = spotlight.languages.edges.slice(0, 5).map((edge) => ({
      name: edge.node.name,
      bytes: edge.size,
      fraction: sum ? edge.size / sum : 0,
    }));
  }

  const syncDate = now.toISOString().slice(0, 10);

  return {
    user,
    weeks,
    days,
    totalContributions,
    commits: user.contributionsCollection.totalCommitContributions,
    activeDays: activeDays.length,
    peakDay,
    currentStreak,
    longestStreak,
    monthlyValues,
    languages,
    totalBytes,
    totalSkills: PERSON.skillGroups.reduce((sum, g) => sum + g.count, 0),
    stats: {
      contributions: totalContributions,
      commits: user.contributionsCollection.totalCommitContributions,
      restrictedContributions: user.contributionsCollection.restrictedContributionsCount || 0,
      repos: user.repositories.totalCount,
      stars: totalStars,
      forks: totalForks,
      followers: user.followers.totalCount,
      following: user.following.totalCount,
      reposThisYear,
      currentYear,
      syncDate,
    },
    spotlight: spotlight
      ? {
          ...spotlight,
          blurb: REPO_BLURBS[spotlight.name] || spotlight.description || "Public repository on GitHub.",
          languages: spotlightLanguages,
        }
      : null,
  };
}

// ---------------------------------------------------------------------------
// Hero SVG (theme-aware)
// ---------------------------------------------------------------------------
function renderHero(data, T) {
  const W = 1200;
  const H = 340;
  const cx = 985;
  const cy = 174;
  const nodeR = 120;
  const hubR = 80;
  const nodeColors = T.nodeColors;
  const nodes = [
    { label: "AI", angle: -90, anchor: "middle", lx: cx, ly: cy - nodeR - 20 },
    { label: "DATA", angle: -30, anchor: "start", lx: cx + nodeR * Math.cos(-Math.PI / 6) + 13, ly: cy + nodeR * Math.sin(-Math.PI / 6) + 4 },
    { label: "CLOUD", angle: 30, anchor: "start", lx: cx + nodeR * Math.cos(Math.PI / 6) + 13, ly: cy + nodeR * Math.sin(Math.PI / 6) + 4 },
    { label: "REACT", angle: 90, anchor: "middle", lx: cx, ly: cy + nodeR + 25 },
    { label: "KAFKA", angle: 150, anchor: "end", lx: cx + nodeR * Math.cos((5 * Math.PI) / 6) - 13, ly: cy + nodeR * Math.sin((5 * Math.PI) / 6) + 4 },
    { label: "GO", angle: 210, anchor: "end", lx: cx + nodeR * Math.cos((7 * Math.PI) / 6) - 13, ly: cy + nodeR * Math.sin((7 * Math.PI) / 6) + 4 },
  ];

  const orbitNodes = nodes
    .map((node, i) => {
      const rad = (node.angle * Math.PI) / 180;
      const color = nodeColors[i];
      const nx = cx + Math.cos(rad) * nodeR;
      const ny = cy + Math.sin(rad) * nodeR;
      const sx = cx + Math.cos(rad) * (hubR + 7);
      const sy = cy + Math.sin(rad) * (hubR + 7);
      const ex = cx + Math.cos(rad) * (nodeR - 9);
      const ey = cy + Math.sin(rad) * (nodeR - 9);
      return `
        <line class="flow" x1="${r2(sx)}" y1="${r2(sy)}" x2="${r2(ex)}" y2="${r2(ey)}" stroke="${color}" stroke-opacity=".6" stroke-width="1.4" stroke-dasharray="3 7" stroke-linecap="round"/>
        <circle cx="${r2(nx)}" cy="${r2(ny)}" r="9" fill="${color}" opacity=".13"/>
        <circle cx="${r2(nx)}" cy="${r2(ny)}" r="4.2" fill="${color}"/>
        <text x="${r2(node.lx)}" y="${r2(node.ly)}" text-anchor="${node.anchor}" class="mono" font-size="11.5" font-weight="600" letter-spacing="1.4" fill="${T.textSecondary}">${esc(node.label)}</text>`;
    })
    .join("");

  const twinkles = [
    [742, 58, nodeColors[0], "2.8s", "0s"],
    [790, 272, nodeColors[1], "3.6s", ".4s"],
    [835, 86, nodeColors[2], "3.2s", ".9s"],
    [1138, 72, nodeColors[0], "3.9s", ".2s"],
    [1142, 270, nodeColors[4], "2.9s", ".6s"],
    [706, 176, nodeColors[2], "4.1s", "1.2s"],
    [1112, 184, nodeColors[1], "3.4s", "1.5s"],
  ]
    .map(
      ([x, y, color, dur, delay]) =>
        `<circle class="pulse" cx="${x}" cy="${y}" r="1.8" fill="${color}" opacity=".75" style="animation-duration:${dur};animation-delay:${delay}"/>`,
    )
    .join("");

  let pillX = 64;
  const pillMarkup = PERSON.heroPills
    .map((label, i) => {
      const width = Math.ceil(label.length * 8.1 + 30);
      const x = pillX;
      pillX += width + 10;
      const accent = i === 0;
      return `
        <rect x="${x}" y="266" width="${width}" height="32" rx="16" fill="${accent ? T.pillGoodFill : T.pillFill}" stroke="${accent ? T.pillGoodStroke : T.pillStroke}"/>
        <text x="${x + width / 2}" y="286.5" text-anchor="middle" class="mono" font-size="11.5" font-weight="600" letter-spacing=".9" fill="${accent ? T.pillGoodText : T.pillText}">${esc(label)}</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="heroTitle heroDesc">
  <title id="heroTitle">${esc(PERSON.name)} — ${esc(PERSON.title)}</title>
  <desc id="heroDesc">${esc(PERSON.heroTagline)} AI platforms, real-time data, full-stack products and systems at scale.</desc>
  <defs>
    <style>
      text { font-family: ${FONT_STACK}; }
      .mono { font-family: ${MONO_STACK}; }
      .pulse { animation: heroPulse 2.6s ease-in-out infinite; }
      .flow { animation: heroFlow 1.8s linear infinite; }
      .spin { animation: heroSpin 52s linear infinite; transform-origin: ${cx}px ${cy}px; transform-box: view-box; }
      @keyframes heroPulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
      @keyframes heroFlow { to { stroke-dashoffset: -20; } }
      @keyframes heroSpin { to { transform: rotate(360deg); } }
      @media (prefers-reduced-motion: reduce) { .pulse, .flow, .spin { animation: none !important; } }
    </style>
    <linearGradient id="heroBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${T.canvas0}"/>
      <stop offset=".55" stop-color="${T.canvas1}"/>
      <stop offset="1" stop-color="${T.canvas2}"/>
    </linearGradient>
    <radialGradient id="heroGlowA" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${T.glowA}" stop-opacity="${T.glowAOpacity}"/>
      <stop offset="1" stop-color="${T.glowA}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="heroGlowB" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${T.glowB}" stop-opacity="${T.glowBOpacity}"/>
      <stop offset="1" stop-color="${T.glowB}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="heroHub" cx="50%" cy="35%" r="75%">
      <stop offset="0" stop-color="${T.hub0}"/>
      <stop offset=".55" stop-color="${T.hub1}"/>
      <stop offset="1" stop-color="${T.hub2}"/>
    </radialGradient>
    <linearGradient id="heroBorder" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${T.border0}"/>
      <stop offset=".45" stop-color="${T.border1}"/>
      <stop offset="1" stop-color="${T.border2}"/>
    </linearGradient>
    <linearGradient id="heroName" x1="0" y1="0" x2="1" y2=".2">
      <stop offset="0" stop-color="${T.name0}"/>
      <stop offset=".65" stop-color="${T.name1}"/>
      <stop offset="1" stop-color="${T.name2}"/>
    </linearGradient>
    <linearGradient id="heroRing" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${T.grad0}"/>
      <stop offset=".5" stop-color="${T.grad1}"/>
      <stop offset="1" stop-color="${T.grad2}"/>
    </linearGradient>
    <linearGradient id="heroFadeLeft" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${T.heroFade}" stop-opacity=".96"/>
      <stop offset=".7" stop-color="${T.heroFade}" stop-opacity=".6"/>
      <stop offset="1" stop-color="${T.heroFade}" stop-opacity="0"/>
    </linearGradient>
    <pattern id="heroDots" width="26" height="26" patternUnits="userSpaceOnUse">
      <circle cx="1.2" cy="1.2" r="1.05" fill="${T.dots}" opacity=".8"/>
    </pattern>
    <clipPath id="heroClip"><rect width="${W}" height="${H}" rx="26"/></clipPath>
  </defs>

  <g clip-path="url(#heroClip)">
    <rect width="${W}" height="${H}" fill="url(#heroBg)"/>
    <rect width="${W}" height="${H}" fill="url(#heroDots)" opacity="${T.dotsOpacity}"/>
    <rect x="0" y="0" width="750" height="${H}" fill="url(#heroFadeLeft)"/>
    <circle cx="120" cy="300" r="360" fill="url(#heroGlowA)"/>
    <circle cx="1050" cy="80" r="320" fill="url(#heroGlowB)"/>

    <!-- faint technical arcs -->
    <g fill="none" stroke="${T.arcStroke}" stroke-width="1" opacity=".7">
      <path d="M 720,${H} A 330,330 0 0 1 860,-10"/>
      <path d="M 770,${H} A 280,280 0 0 1 900,-10"/>
      <path d="M 630,0 H 1200"/>
      <path d="M 680,${H} H 1200"/>
    </g>

    <!-- left: identity -->
    <circle class="pulse" cx="69" cy="66" r="4.2" fill="${T.greenBright}"/>
    <circle cx="69" cy="66" r="8" fill="${T.greenBright}" opacity=".14"/>
    <text x="83" y="71" class="mono" font-size="12.5" font-weight="600" letter-spacing="1.9" fill="${T.greenBright}">GITHUB PROFILE  /  ${esc(PERSON.handle.toUpperCase())}</text>

    <text x="62" y="152" font-size="68" font-weight="800" letter-spacing="-2" fill="url(#heroName)">${esc(PERSON.name)}</text>
    <rect x="64" y="170" width="58" height="4" rx="2" fill="${T.green}"/>
    <rect x="128" y="170" width="20" height="4" rx="2" fill="${T.blue}" opacity=".8"/>

    <text x="64" y="209">
      <tspan font-size="26" font-weight="700" fill="${T.greenBright}">${esc(PERSON.title)}</tspan>
      <tspan dx="13" font-size="22" fill="${T.textMuted}">/</tspan>
      <tspan dx="13" font-size="21" font-weight="500" fill="${T.textBody}">AI · Real-time · Full-stack</tspan>
    </text>
    <text x="64" y="241" font-size="17.5" fill="${T.textSecondary}">${esc(PERSON.heroTagline)}</text>
    ${pillMarkup}

    <!-- right: engineering constellation -->
    <circle cx="${cx}" cy="${cy}" r="132" fill="none" stroke="${T.lineStrong}" stroke-width="1"/>
    <circle cx="${cx}" cy="${cy}" r="146" fill="none" stroke="${T.lineSubtle}" stroke-width="1" stroke-dasharray="2 10"/>
    <circle class="spin" cx="${cx}" cy="${cy}" r="106" fill="none" stroke="url(#heroRing)" stroke-width="1.4" stroke-opacity=".75" stroke-dasharray="3 10" stroke-linecap="round"/>

    ${orbitNodes}

    <circle cx="${cx}" cy="${cy}" r="96" fill="${T.hubGlow}" opacity="${T.hubGlowOpacity}"/>
    <circle cx="${cx}" cy="${cy}" r="${hubR}" fill="url(#heroHub)" stroke="url(#heroRing)" stroke-width="1.6"/>
    <circle cx="${cx}" cy="${cy}" r="${hubR - 9}" fill="none" stroke="${T.hubInnerStroke}" stroke-width="1" stroke-dasharray="2 5" opacity=".85"/>
    <text x="${cx}" y="181" text-anchor="middle" font-size="48" font-weight="800" letter-spacing="-1" fill="url(#heroName)">AC</text>
    <text x="${cx}" y="203" text-anchor="middle" class="mono" font-size="10.5" font-weight="600" letter-spacing="2.2" fill="${T.greenBright}">10+ YRS</text>
    <circle class="pulse" cx="${cx}" cy="${cy - hubR}" r="3.4" fill="${T.green}"/>
    ${twinkles}
  </g>

  <rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="26" fill="none" stroke="url(#heroBorder)" stroke-width="1.5"/>
</svg>
`;
}

// ---------------------------------------------------------------------------
// Dashboard SVG (theme-aware)
// ---------------------------------------------------------------------------
function renderKpiIcon(type, color) {
  switch (type) {
    case "pulse":
      return `<polyline points="-9,1 -4,1 -1,-6.5 3,8 6,0 9,1" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    case "commit":
      return `<circle cx="0" cy="0" r="3.6" fill="none" stroke="${color}" stroke-width="2"/><line x1="-9" y1="0" x2="-4.5" y2="0" stroke="${color}" stroke-width="2" stroke-linecap="round"/><line x1="4.5" y1="0" x2="9" y2="0" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`;
    case "repo":
      return `<rect x="-7" y="-8.5" width="14" height="17" rx="3" fill="none" stroke="${color}" stroke-width="2"/><line x1="-2.5" y1="-8.5" x2="-2.5" y2="8.5" stroke="${color}" stroke-width="2"/>`;
    case "star":
      return `<path d="M0,-8.6 L2.5,-3.2 L8.3,-2.5 L4,1.6 L5,7.4 L0,4.5 L-5,7.4 L-4,1.6 L-8.3,-2.5 L-2.5,-3.2 Z" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>`;
    case "users":
      return `<circle cx="-2.4" cy="-3.6" r="3.4" fill="none" stroke="${color}" stroke-width="1.8"/><path d="M-8.6,7.4 C-8.6,3 -5.8,1.3 -2.4,1.3 C1,1.3 3.8,3 3.8,7.4" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/><path d="M4.8,-5.6 a2.8,2.8 0 0 1 0,5.3 M6.4,1.7 C8.2,2.3 9.2,3.9 9.2,6.4" fill="none" stroke="${color}" stroke-width="1.6" stroke-linecap="round"/>`;
    default:
      return "";
  }
}

function renderDashboard(data, T) {
  const W = 1200;
  const H = 1140;
  const M = 40;
  const innerLeft = 68;
  const innerRight = 1160 - 28;
  const { stats, languages, totalBytes, totalContributions, monthlyValues, peakDay, currentStreak, longestStreak, activeDays } = data;
  const langCount = languages.length;
  const activeLabel = `${activeDays} active day${activeDays === 1 ? "" : "s"}`;
  const peakLabel = peakDay ? `peak ${fmt(peakDay.contributionCount)} in a day` : "no contributions yet";
  const streakLabel = `current streak ${currentStreak}d · longest ${longestStreak}d`;

  // --- Background + defs ---------------------------------------------------
  const defs = `
  <defs>
    <style>
      text { font-family: ${FONT_STACK}; }
      .mono { font-family: ${MONO_STACK}; }
      .pulse { animation: dbPulse 2.4s ease-in-out infinite; }
      .breathe { animation: dbBreathe 5.5s ease-in-out infinite; }
      .spin-slow { animation: dbSpin 44s linear infinite; transform-origin: 945px 396px; transform-box: view-box; }
      .scan { animation: dbScan 11s linear infinite; }
      @keyframes dbPulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
      @keyframes dbBreathe { 0%, 100% { opacity: .86; } 50% { opacity: 1; } }
      @keyframes dbSpin { to { transform: rotate(360deg); } }
      @keyframes dbScan { 0% { transform: translateX(-60px); } 100% { transform: translateX(610px); } }
      @media (prefers-reduced-motion: reduce) { .pulse, .breathe, .spin-slow, .scan { animation: none !important; } }
    </style>
    <linearGradient id="dbBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${T.canvas0}"/>
      <stop offset=".55" stop-color="${T.canvas1}"/>
      <stop offset="1" stop-color="${T.canvas2}"/>
    </linearGradient>
    <radialGradient id="dbGlowA" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${T.glowA}" stop-opacity="${T.glowAOpacity}"/>
      <stop offset="1" stop-color="${T.glowA}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="dbGlowB" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="${T.glowB}" stop-opacity="${T.glowBOpacity}"/>
      <stop offset="1" stop-color="${T.glowB}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="dbBorder" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${T.border0}"/>
      <stop offset=".5" stop-color="${T.border1}"/>
      <stop offset="1" stop-color="${T.border2}"/>
    </linearGradient>
    <linearGradient id="panelFill" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${T.panel0}"/>
      <stop offset="1" stop-color="${T.panel1}"/>
    </linearGradient>
    <linearGradient id="spotFill" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${T.spot0}"/>
      <stop offset="1" stop-color="${T.spot1}"/>
    </linearGradient>
    <linearGradient id="accentGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${T.grad0}"/>
      <stop offset=".55" stop-color="${T.grad1}"/>
      <stop offset="1" stop-color="${T.grad2}"/>
    </linearGradient>
    <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${T.barTop}"/>
      <stop offset="1" stop-color="${T.barBottom}"/>
    </linearGradient>
    <linearGradient id="scanGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${T.scan}" stop-opacity="0"/>
      <stop offset=".5" stop-color="${T.scan}" stop-opacity="${T.scanOpacity}"/>
      <stop offset="1" stop-color="${T.scan}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="radarFill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${T.grad0}" stop-opacity="${T.radarFillTopOpacity}"/>
      <stop offset="1" stop-color="${T.grad1}" stop-opacity="${T.radarFillBottomOpacity}"/>
    </linearGradient>
    <linearGradient id="radarStroke" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${T.grad0}"/>
      <stop offset=".55" stop-color="${T.grad1}"/>
      <stop offset="1" stop-color="${T.grad2}"/>
    </linearGradient>
    <linearGradient id="dividerGrad" gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="1160" y2="0">
      <stop offset="0" stop-color="${T.lineStrong}" stop-opacity="0"/>
      <stop offset=".5" stop-color="${T.lineStrong}"/>
      <stop offset="1" stop-color="${T.lineStrong}" stop-opacity="0"/>
    </linearGradient>
    <pattern id="dbDots" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="1.2" cy="1.2" r="1.05" fill="${T.dots}" opacity=".75"/>
    </pattern>
    <clipPath id="frameClip"><rect width="${W}" height="${H}" rx="26"/></clipPath>
    <clipPath id="heatClip"><rect x="100" y="340" width="581" height="75" rx="4"/></clipPath>
  </defs>`;

  // --- Header --------------------------------------------------------------
  const header = `
  <g>
    <rect x="${M}" y="40" width="5" height="23" rx="2.5" fill="url(#accentGrad)"/>
    <text x="${M + 17}" y="59" class="mono" font-size="19" font-weight="700" letter-spacing="2.4" fill="${T.textStrong}">GITHUB DASHBOARD</text>
    <text x="${M + 260}" y="59" class="mono" font-size="12" font-weight="500" letter-spacing="1.4" fill="${T.textMuted}">/ LIVE TELEMETRY</text>
    <rect x="932" y="38" width="228" height="32" rx="16" fill="${T.pillGoodFill}" stroke="${T.pillGoodStroke}"/>
    <circle class="pulse" cx="952" cy="54" r="4" fill="${T.greenBright}"/>
    <circle cx="952" cy="54" r="7.5" fill="${T.greenBright}" opacity=".14"/>
    <text x="964" y="58.5" class="mono" font-size="11.5" font-weight="600" letter-spacing="1" fill="${T.pillGoodText}">SYNCED · ${esc(stats.syncDate)}</text>
  </g>`;

  // --- KPI cards -----------------------------------------------------------
  const kpiDefs = [
    {
      label: "CONTRIBUTIONS",
      value: fmt(stats.contributions),
      sub: stats.restrictedContributions > 0 ? "public + private activity" : "in the last year",
      color: T.green,
      icon: "pulse",
    },
    {
      label: "PUBLIC COMMITS",
      value: fmt(stats.commits),
      sub: stats.restrictedContributions > 0
        ? `${fmt(stats.restrictedContributions)} private contributions`
        : "in the last year",
      color: T.blue,
      icon: "commit",
    },
    {
      label: "PUBLIC REPOS",
      value: fmt(stats.repos),
      sub: stats.reposThisYear ? `${stats.reposThisYear} started in ${stats.currentYear}` : "building in public",
      color: T.purple,
      icon: "repo",
    },
    { label: "STARS EARNED", value: fmt(stats.stars), sub: "across public repos", color: T.yellow, icon: "star" },
    { label: "FOLLOWERS", value: fmt(stats.followers), sub: `${fmt(stats.following)} following`, color: T.pink, icon: "users" },
  ];
  const kpiGap = 16;
  const kpiW = (W - 2 * M - 4 * kpiGap) / 5;
  const kpiCards = kpiDefs
    .map((kpi, i) => {
      const x = M + i * (kpiW + kpiGap);
      const valueSize = kpi.value.length > 5 ? 32 : kpi.value.length > 4 ? 36 : 41;
      const cxIcon = x + kpiW - 34;
      return `
      <g>
        <rect x="${r2(x)}" y="86" width="${r2(kpiW)}" height="124" rx="18" fill="url(#panelFill)" stroke="${T.panelStroke}"/>
        <rect x="${r2(x + 20)}" y="101" width="24" height="3" rx="1.5" fill="${kpi.color}" opacity=".9"/>
        <text x="${r2(x + 20)}" y="123" class="mono" font-size="10.8" font-weight="600" letter-spacing="1.35" fill="${T.textSecondary}">${esc(kpi.label)}</text>
        <circle cx="${r2(cxIcon)}" cy="113" r="17" fill="${kpi.color}" fill-opacity=".1" stroke="${kpi.color}" stroke-opacity=".35"/>
        <g transform="translate(${r2(cxIcon)} 113)">${renderKpiIcon(kpi.icon, kpi.color)}</g>
        <text x="${r2(x + 20)}" y="171" font-size="${valueSize}" font-weight="800" letter-spacing="-1" fill="${kpi.color}">${esc(kpi.value)}</text>
        <text x="${r2(x + 20)}" y="195" font-size="12.5" fill="${T.textMuted}">${esc(kpi.sub)}</text>
      </g>`;
    })
    .join("");

  // --- Contribution heatmap -------------------------------------------------
  const gridX = 100;
  const gridY = 340;
  const step = 11;
  const cell = 9;
  const cols = data.weeks.length;
  const gridW = (cols - 1) * step + cell;
  const gridH = 6 * step + cell;
  const heatFills = T.heat;
  function heatLevel(count) {
    if (!count) return 0;
    if (count <= 1) return 1;
    if (count <= 3) return 2;
    if (count <= 6) return 3;
    return 4;
  }

  const cells = data.weeks
    .map((week, col) =>
      week.contributionDays
        .map((day) => {
          const level = heatLevel(day.contributionCount);
          const row = day.weekday;
          const x = gridX + col * step;
          const y = gridY + row * step;
          const fill = heatFills[level];
          return `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.4" fill="${fill}"${level === 0 ? ` stroke="${T.heatEmptyStroke}" stroke-width=".6"` : ""}/>`;
        })
        .join(""),
    )
    .join("");

  const monthLabels = [];
  let previousMonth = null;
  data.weeks.forEach((week, col) => {
    const first = week.contributionDays[0];
    if (!first) return;
    const dt = new Date(`${first.date}T00:00:00Z`);
    const key = `${dt.getUTCFullYear()}-${dt.getUTCMonth()}`;
    if (key !== previousMonth) {
      previousMonth = key;
      const rawX = gridX + col * step;
      const label = MONTHS[dt.getUTCMonth()];
      const isLast = rawX + 24 > gridX + gridW;
      const x = isLast ? gridX + gridW : rawX;
      monthLabels.push(
        `<text x="${x}" y="330" text-anchor="${isLast ? "end" : "start"}" class="mono" font-size="10.5" font-weight="500" letter-spacing=".6" fill="${T.textMuted}">${label}</text>`,
      );
    }
  });

  const dayLabels = [
    { row: 1, label: "Mon" },
    { row: 3, label: "Wed" },
    { row: 5, label: "Fri" },
  ]
    .map(
      (d) =>
        `<text x="${gridX - 9}" y="${gridY + d.row * step + 7.8}" text-anchor="end" class="mono" font-size="10" fill="${T.textMuted}">${d.label}</text>`,
    )
    .join("");

  const heatRight = M + 670 - 28; // right inner edge of the contribution panel (682)
  const legendSquares = heatFills
    .map((fill, i) => `<rect x="${594 + i * 11}" y="425" width="8" height="8" rx="2" fill="${fill}"${i === 0 ? ` stroke="${T.heatEmptyStroke}" stroke-width=".6"` : ""}/>`)
    .join("");

  // Monthly cadence bars
  const chartX = 68;
  const chartW = 614;
  const chartTop = 498;
  const baselineY = 632;
  const chartH = baselineY - chartTop;
  const maxMonthly = Math.max(4, ...monthlyValues.map((m) => m.value));
  const slotW = chartW / monthlyValues.length;
  const barW = 24;
  const gridLines = [0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = r2(baselineY - chartH * f);
      return `<line x1="${chartX}" y1="${y}" x2="${chartX + chartW}" y2="${y}" stroke="${T.lineSubtle}" stroke-width="1" stroke-dasharray="3 6" opacity="${f === 1 ? ".95" : ".8"}"/>`;
    })
    .join("");
  const bars = monthlyValues
    .map((month, i) => {
      const x = chartX + i * slotW + (slotW - barW) / 2;
      const h = month.value > 0 ? Math.max(8, (month.value / maxMonthly) * chartH) : 3;
      const y = baselineY - h;
      const isLast = i === monthlyValues.length - 1;
      const labelFill = isLast ? T.greenBright : T.textMuted;
      const bar =
        month.value > 0
          ? `<rect x="${r2(x)}" y="${r2(y)}" width="${barW}" height="${r2(h)}" rx="5" fill="url(#barGrad)"/>`
          : `<rect x="${r2(x)}" y="${r2(baselineY - 3)}" width="${barW}" height="3" rx="1.5" fill="${T.barEmpty}"/>`;
      const valueText =
        month.value > 0
          ? `<text x="${r2(x + barW / 2)}" y="${r2(y - 7)}" text-anchor="middle" class="mono" font-size="11" font-weight="700" fill="${T.textStrong}">${fmt(month.value)}</text>`
          : "";
      return `${bar}${valueText}<text x="${r2(x + barW / 2)}" y="654" text-anchor="middle" class="mono" font-size="10.5" font-weight="500" letter-spacing=".2" fill="${labelFill}">${month.label}</text>`;
    })
    .join("");

  const heatmapPanel = `
  <g>
    <rect x="${M}" y="230" width="670" height="460" rx="20" fill="url(#panelFill)" stroke="${T.panelStroke}"/>
    <text x="${innerLeft}" y="268" class="mono" font-size="14.5" font-weight="700" letter-spacing="1.9" fill="${T.textStrong}">CONTRIBUTION SIGNAL</text>
    <text x="${innerLeft}" y="293" font-size="13.5" fill="${T.textSecondary}">${fmt(totalContributions)} contribution${totalContributions === 1 ? "" : "s"} in the last year · ${esc(activeLabel)} · ${esc(peakLabel)}</text>
    ${monthLabels.join("")}
    ${dayLabels}
    ${cells}
    <g clip-path="url(#heatClip)"><rect class="scan" x="${gridX}" y="${gridY}" width="46" height="${gridH}" fill="url(#scanGrad)"/></g>
    <text x="586" y="433.5" text-anchor="end" class="mono" font-size="9.5" letter-spacing=".7" fill="${T.textMuted}">LESS</text>
    ${legendSquares}
    <text x="${heatRight}" y="433.5" text-anchor="end" class="mono" font-size="9.5" letter-spacing=".7" fill="${T.textMuted}">MORE</text>
    <line x1="${innerLeft}" y1="455" x2="${heatRight}" y2="455" stroke="${T.lineSubtle}" stroke-width="1"/>
    <text x="${innerLeft}" y="481" class="mono" font-size="11.2" font-weight="600" letter-spacing="1.5" fill="${T.textSecondary}">MONTHLY CADENCE</text>
    <text x="${heatRight}" y="481" text-anchor="end" class="mono" font-size="10.5" font-weight="500" letter-spacing="1.1" fill="${T.textMuted}">${esc(streakLabel.toUpperCase())}</text>
    ${gridLines}
    <line x1="${chartX}" y1="${baselineY}" x2="${chartX + chartW}" y2="${baselineY}" stroke="${T.lineStrong}" stroke-width="1.2"/>
    ${bars}
  </g>`;

  // --- Language donut -------------------------------------------------------
  const donutCx = 945;
  const donutCy = 396;
  const donutR = 72;
  const donutStroke = 22;
  const C = 2 * Math.PI * donutR;
  let cumulative = 0;
  const donutSegments =
    langCount === 0
      ? ""
      : languages
          .map((lang) => {
            const len = lang.fraction * C;
            const gap = langCount > 1 ? 4 : 0;
            const draw = Math.max(len - gap, 0.2);
            const offset = cumulative;
            cumulative += len;
            return `<circle cx="${donutCx}" cy="${donutCy}" r="${donutR}" fill="none" stroke="${languageColor(lang.name, T)}" stroke-width="${donutStroke}" stroke-dasharray="${r2(draw)} ${r2(C - draw)}" stroke-dashoffset="${r2(-offset)}"/>`;
          })
          .join("\n      ");

  const legendTop = 521;
  const rowH = Math.min(42, (662 - legendTop) / Math.max(langCount, 1));
  const legend =
    langCount === 0
      ? `<text x="945" y="550" text-anchor="middle" font-size="14" fill="${T.textSecondary}">No public language data yet</text>`
      : languages
          .map((lang, i) => {
            const baseline = legendTop + i * rowH;
            const barW = 352 * lang.fraction;
            const color = languageColor(lang.name, T);
            return `
        <circle cx="765" cy="${r2(baseline - 5)}" r="8" fill="${color}" opacity=".15"/>
        <circle cx="765" cy="${r2(baseline - 5)}" r="4.8" fill="${color}"/>
        <text x="780" y="${r2(baseline)}" font-size="15" font-weight="600" fill="${T.textStrong}">${esc(lang.name)}</text>
        <text x="${innerRight}" y="${r2(baseline)}" text-anchor="end" font-size="14" font-weight="700" fill="${T.textStrong}">${formatPercent(lang.fraction)}</text>
        <rect x="780" y="${r2(baseline + 9)}" width="352" height="4" rx="2" fill="${T.track}"/>
        <rect x="780" y="${r2(baseline + 9)}" width="${r2(Math.max(2, barW))}" height="4" rx="2" fill="${color}"/>`;
          })
          .join("");

  const languagePanel = `
  <g>
    <rect x="730" y="230" width="430" height="460" rx="20" fill="url(#panelFill)" stroke="${T.panelStroke}"/>
    <text x="758" y="268" class="mono" font-size="14.5" font-weight="700" letter-spacing="1.9" fill="${T.textStrong}">LANGUAGE DNA</text>
    <text x="758" y="293" font-size="13.5" fill="${T.textSecondary}">${formatBytes(totalBytes)} across public repositories</text>

    <circle class="spin-slow" cx="${donutCx}" cy="${donutCy}" r="${donutR + 17}" fill="none" stroke="${T.donutRingStroke}" stroke-width="1.2" stroke-dasharray="2 7" stroke-linecap="round" opacity=".85"/>
    <circle cx="${donutCx}" cy="${donutCy}" r="${donutR}" fill="none" stroke="${T.track}" stroke-width="${donutStroke}"/>
    <g transform="rotate(-90 ${donutCx} ${donutCy})">
      ${donutSegments}
    </g>
    <circle cx="${donutCx}" cy="${donutCy}" r="${donutR - 15}" fill="none" stroke="${T.lineSubtle}" stroke-width="1" opacity=".8"/>
    <text x="${donutCx}" y="${donutCy - 3}" text-anchor="middle" font-size="27" font-weight="800" letter-spacing="-.6" fill="${T.textStrong}">${formatBytes(totalBytes)}</text>
    <text x="${donutCx}" y="${donutCy + 17}" text-anchor="middle" class="mono" font-size="10.2" font-weight="600" letter-spacing="1.3" fill="${T.textSecondary}">${langCount} LANGUAGE${langCount === 1 ? "" : "S"}</text>
    ${legend}
  </g>`;

  // --- Engineering breadth radar -------------------------------------------
  const rcx = 335;
  const rcy = 916;
  const R = 84;
  const radarAngles = [-90, -30, 30, 90, 150, 210].map((a) => (a * Math.PI) / 180);
  const rPoint = (i, radius) => [r2(rcx + Math.cos(radarAngles[i]) * radius), r2(rcy + Math.sin(radarAngles[i]) * radius)];
  const polygonPoints = (values) =>
    values
      .map((v, i) => {
        const [x, y] = rPoint(i, v);
        return `${x},${y}`;
      })
      .join(" ");
  const levels = [0.25, 0.5, 0.75, 1]
    .map(
      (level) =>
        `<polygon points="${polygonPoints(radarAngles.map(() => R * level))}" fill="none" stroke="${level === 1 ? T.lineStrong : T.lineSubtle}" stroke-width="${level === 1 ? 1.4 : 1}"/>`,
    )
    .join("");
  const spokes = radarAngles
    .map((_, i) => {
      const [x, y] = rPoint(i, R);
      return `<line x1="${rcx}" y1="${rcy}" x2="${x}" y2="${y}" stroke="${T.lineSubtle}" stroke-width="1"/>`;
    })
    .join("");
  const radarValues = PERSON.skillGroups.map((g) => Math.min(1, g.count / 10));
  const dataPoints = radarValues.map((v, i) => rPoint(i, R * v));
  const dataPolygon = dataPoints.map(([x, y]) => `${x},${y}`).join(" ");
  const dataDots = dataPoints
    .map(([x, y], i) => {
      const color = T.nodeColors[i % 6];
      return `<circle cx="${x}" cy="${y}" r="7" fill="${color}" opacity=".15"/><circle cx="${x}" cy="${y}" r="3.2" fill="${color}" stroke="${T.pointStroke}" stroke-width="1.2"/>`;
    })
    .join("");
  const labelRadius = 113;
  const radarLabels = PERSON.skillGroups
    .map((group, i) => {
      const angle = radarAngles[i];
      const px = rcx + Math.cos(angle) * labelRadius;
      const py = rcy + Math.sin(angle) * labelRadius;
      const cos = Math.cos(angle);
      let anchor = "middle";
      let dx = 0;
      let dy = 4;
      if (Math.abs(cos) > 0.2) {
        anchor = cos > 0 ? "start" : "end";
        dx = cos > 0 ? 5 : -5;
        dy = 4;
      }
      if (Math.sin(angle) < -0.9) dy = 0;
      if (Math.sin(angle) > 0.9) dy = 7;
      return `<text x="${r2(px + dx)}" y="${r2(py + dy)}" text-anchor="${anchor}" class="mono" font-size="11.2" font-weight="600" letter-spacing=".7" fill="${T.textSecondary}">${esc(group.label)}<tspan dx="7" font-weight="700" fill="${T.greenBright}">${group.count}</tspan></text>`;
    })
    .join("");

  const radarPanel = `
  <g>
    <rect x="${M}" y="710" width="590" height="340" rx="20" fill="url(#panelFill)" stroke="${T.panelStroke}"/>
    <text x="${innerLeft}" y="748" class="mono" font-size="14.5" font-weight="700" letter-spacing="1.9" fill="${T.textStrong}">ENGINEERING BREADTH</text>
    <text x="${innerLeft}" y="773" font-size="13.5" fill="${T.textSecondary}">${data.totalSkills} technologies across ${PERSON.skillGroups.length} domains · 10+ years</text>
    ${levels}
    ${spokes}
    <polygon class="breathe" points="${dataPolygon}" fill="url(#radarFill)" stroke="url(#radarStroke)" stroke-width="2.4" stroke-linejoin="round"/>
    ${dataDots}
    <circle cx="${rcx}" cy="${rcy}" r="2.2" fill="${T.greenBright}"/>
    ${radarLabels}
  </g>`;

  // --- Project spotlight ----------------------------------------------------
  let spotlightInner = "";
  if (data.spotlight) {
    const repo = data.spotlight;
    const descLines = wrapWords(repo.blurb, 55, 2);
    const langBarW = 410;
    let segX = 700;
    const langSegments = repo.languages
      .map((lang, i) => {
        const isLast = i === repo.languages.length - 1;
        const full = lang.fraction * langBarW;
        const w = Math.max(3, full - (isLast ? 0 : 3));
        const markup = `<rect x="${r2(segX)}" y="929" width="${r2(w)}" height="8" rx="4" fill="${languageColor(lang.name, T)}"/>`;
        segX += full;
        return markup;
      })
      .join("");
    const primary = repo.languages[0];
    const desc = descLines
      .map((line, i) => `<text x="700" y="${888 + i * 20}" font-size="14.5" fill="${T.textBody}">${esc(line)}</text>`)
      .join("");
    const lastPush = formatDateUTC(repo.pushedAt);
    const repoNameSize = repo.name.length > 22 ? 17 : repo.name.length > 16 ? 20 : 24;
    spotlightInner = `
    <rect x="678" y="790" width="454" height="232" rx="16" fill="url(#spotFill)" stroke="${T.spotStroke}"/>
    <rect x="700" y="812" width="44" height="44" rx="12" fill="url(#accentGrad)"/>
    <text x="722" y="841" text-anchor="middle" class="mono" font-size="18" font-weight="800" fill="${T.iconTileText}">&lt;/&gt;</text>
    <text x="758" y="835" font-size="${repoNameSize}" font-weight="750" letter-spacing="-.3" fill="${T.textStrong}">${esc(repo.name)}</text>
    <text x="758" y="855" class="mono" font-size="11.2" font-weight="500" letter-spacing=".3" fill="${T.textMuted}">${esc(LOGIN)} / ${esc(repo.name)}</text>
    <rect x="1062" y="812" width="70" height="24" rx="12" fill="${T.pillGoodFill}" stroke="${T.pillGoodStroke}"/>
    <text x="1097" y="828" text-anchor="middle" class="mono" font-size="9.8" font-weight="700" letter-spacing="1.2" fill="${T.pillGoodText}">PUBLIC</text>
    ${desc}
    <rect x="700" y="929" width="${langBarW}" height="8" rx="4" fill="${T.track}"/>
    ${langSegments}
    ${
      primary
        ? `<circle cx="706" cy="966" r="4.5" fill="${languageColor(primary.name, T)}"/><text x="718" y="971" font-size="13.5" font-weight="600" fill="${T.textStrong}">${esc(primary.name)}</text><text x="${r2(718 + primary.name.length * 8 + 8)}" y="971" class="mono" font-size="11.5" fill="${T.textMuted}">${formatPercent(primary.fraction)}</text>`
        : ""
    }
    <text x="${innerRight}" y="971" text-anchor="end" class="mono" font-size="11.2" font-weight="500" letter-spacing=".6" fill="${T.textMuted}"><tspan fill="${T.star}" font-size="13">★</tspan><tspan dx="4" fill="${T.textStrong}" font-weight="700">${fmt(repo.stargazerCount)}</tspan><tspan dx="16" fill="${T.textMuted}">FORKS</tspan><tspan dx="5" fill="${T.textStrong}" font-weight="700">${fmt(repo.forkCount)}</tspan></text>
    <line x1="700" y1="990" x2="1110" y2="990" stroke="${T.lineSubtle}" stroke-width="1"/>
    <text x="700" y="1009" class="mono" font-size="10.3" font-weight="500" letter-spacing=".9" fill="${T.textMuted}">LAST PUSH · ${esc(lastPush.toUpperCase())}</text>`;
  } else {
    spotlightInner = `
    <rect x="678" y="790" width="454" height="232" rx="16" fill="url(#spotFill)" stroke="${T.spotStroke}"/>
    <text x="905" y="905" text-anchor="middle" font-size="16" fill="${T.textSecondary}">No public repositories yet</text>`;
  }

  const spotlightPanel = `
  <g>
    <rect x="650" y="710" width="510" height="340" rx="20" fill="url(#panelFill)" stroke="${T.panelStroke}"/>
    <text x="678" y="748" class="mono" font-size="14.5" font-weight="700" letter-spacing="1.9" fill="${T.textStrong}">PROJECT SPOTLIGHT</text>
    <text x="678" y="773" font-size="13.5" fill="${T.textSecondary}">Most recently active public project repository</text>
    ${spotlightInner}
  </g>`;

  // --- Footer ---------------------------------------------------------------
  const footer = `
  <g>
    <line x1="40" y1="1076" x2="1160" y2="1076" stroke="url(#dividerGrad)" stroke-width="1"/>
    <text x="${M}" y="1106" class="mono" font-size="10.8" font-weight="500" letter-spacing="1.2" fill="${T.footerText}">${esc(PERSON.name.toUpperCase())}  /  ${esc(PERSON.title.toUpperCase())}  /  ${esc(PERSON.handle.toUpperCase())}</text>
    <text x="1160" y="1106" text-anchor="end" class="mono" font-size="10.8" font-weight="500" letter-spacing="1.2" fill="${T.footerText}">AUTO-REFRESHED EVERY 5 MIN VIA GITHUB ACTIONS</text>
  </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="dashTitle dashDesc">
  <title id="dashTitle">${esc(PERSON.name)} — Live GitHub Dashboard</title>
  <desc id="dashDesc">Contributions: ${fmt(stats.contributions)} including ${fmt(stats.restrictedContributions)} private contributions; public commits: ${fmt(stats.commits)}; public repositories: ${fmt(stats.repos)}; stars: ${fmt(stats.stars)}; followers: ${fmt(stats.followers)}. Top public languages: ${esc(languages.map((l) => `${l.name} ${formatPercent(l.fraction)}`).join(", ") || "none yet")}. Spotlight repository: ${esc(data.spotlight?.name || "none")}.</desc>
  ${defs}
  <g clip-path="url(#frameClip)">
    <rect width="${W}" height="${H}" fill="url(#dbBg)"/>
    <rect width="${W}" height="${H}" fill="url(#dbDots)" opacity="${T.dotsOpacity}"/>
    <circle cx="80" cy="0" r="420" fill="url(#dbGlowA)"/>
    <circle cx="1160" cy="130" r="380" fill="url(#dbGlowB)"/>
    <circle cx="1100" cy="1140" r="300" fill="url(#dbGlowA)" opacity=".6"/>
    ${header}
    ${kpiCards}
    ${heatmapPanel}
    ${languagePanel}
    ${radarPanel}
    ${spotlightPanel}
    ${footer}
  </g>
  <rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="26" fill="none" stroke="url(#dbBorder)" stroke-width="1.5"/>
</svg>
`;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
const data = await fetchDashboardData();
const assetsDir = resolve(ROOT, "assets");
await mkdir(assetsDir, { recursive: true });

const rendered = new Map();
for (const themeName of THEME_ORDER) {
  const T = THEMES[themeName];
  rendered.set(`hero-${themeName}.svg`, renderHero(data, T));
  rendered.set(`dashboard-${themeName}.svg`, renderDashboard(data, T));
}

// GitHub's raw endpoint and image proxy cache aggressively by path (even across query strings).
// Version the dashboard filenames by content hash so every real data change points the README at
// a brand-new path and is visible immediately; delete superseded versioned files to keep the repo clean.
const assetVersion = createHash("sha256")
  .update([...rendered.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, content]) => content).join("\n"))
  .digest("hex")
  .slice(0, 10);

const dashboardFiles = new Map([
  [`dashboard-light-${assetVersion}.svg`, rendered.get("dashboard-light.svg")],
  [`dashboard-dark-${assetVersion}.svg`, rendered.get("dashboard-dark.svg")],
]);
await writeFile(resolve(assetsDir, "hero-light.svg"), rendered.get("hero-light.svg"), "utf8");
await writeFile(resolve(assetsDir, "hero-dark.svg"), rendered.get("hero-dark.svg"), "utf8");
for (const [filename, content] of dashboardFiles) {
  await writeFile(resolve(assetsDir, filename), content, "utf8");
}
for (const filename of await readdir(assetsDir)) {
  if (
    /^dashboard-(?:light|dark)(?:-[a-f0-9]{10})?\.svg$/.test(filename) &&
    !dashboardFiles.has(filename)
  ) {
    await unlink(resolve(assetsDir, filename));
  }
}

const readmePath = resolve(ROOT, "README.md");
try {
  const readme = await readFile(readmePath, "utf8");
  const updated = readme
    .replace(/(\.\/assets\/hero-(?:light|dark)\.svg)(?:\?v=[a-z0-9]+)?/g, "$1")
    .replace(
      /(\.\/assets\/dashboard-(?:light|dark))(?:-[a-f0-9]{10})?\.svg(?:\?v=[a-z0-9]+)?/g,
      `$1-${assetVersion}.svg`,
    );
  if (updated !== readme) {
    await writeFile(readmePath, updated, "utf8");
  }
} catch (error) {
  console.warn(`Could not update README asset versions: ${error.message}`);
}

console.log(
  `Dashboard updated for @${LOGIN} (light + dark, asset v${assetVersion}): ${data.stats.contributions} contributions (${data.stats.restrictedContributions} private), ${data.stats.commits} public commits, ${data.stats.repos} public repos, ${data.stats.stars} stars, ${data.stats.followers} followers, ${data.languages.length} public languages.`,
);
