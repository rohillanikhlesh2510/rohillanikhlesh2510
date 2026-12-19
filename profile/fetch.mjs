import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(__dirname, "config.json");
const outDir = path.join(__dirname, "data");
const outPath = path.join(outDir, "github.json");

const config = JSON.parse(await fs.readFile(configPath, "utf8"));
const username = config.username;
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log("GITHUB_TOKEN not set; skipping GitHub GraphQL fetch (will use existing data or sample data).");
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    name
    followers { totalCount }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "profile-cards-fetcher"
  },
  body: JSON.stringify({ query, variables: { login: username } })
});

if (!res.ok) {
  console.error(`GitHub GraphQL error: ${res.status} ${res.statusText}`);
  process.exit(1);
}

const json = await res.json();
if (json.errors) {
  console.error("GitHub GraphQL returned errors:", JSON.stringify(json.errors));
  process.exit(1);
}

const user = json.data?.user;
if (!user) {
  console.error(`User ${username} not found`);
  process.exit(1);
}

const cal = user.contributionsCollection.contributionCalendar;
const weeks = cal.weeks.map((w) =>
  w.contributionDays.map((d) => ({
    date: d.date,
    count: d.contributionCount,
    level: ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"].indexOf(d.contributionLevel)
  }))
);

const stars = user.repositories.nodes.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);
const langMap = new Map();
for (const repo of user.repositories.nodes) {
  for (const edge of repo.languages?.edges || []) {
    const prev = langMap.get(edge.node.name) || { name: edge.node.name, color: edge.node.color || "#E1141A", size: 0 };
    prev.size += edge.size;
    langMap.set(edge.node.name, prev);
  }
}
const languages = [...langMap.values()].sort((a, b) => b.size - a.size);

const payload = {
  fetchedAt: new Date().toISOString(),
  username,
  followers: user.followers.totalCount,
  stats: {
    commits: user.contributionsCollection.totalCommitContributions + user.contributionsCollection.restrictedContributionsCount,
    prs: user.contributionsCollection.totalPullRequestContributions,
    issues: user.contributionsCollection.totalIssueContributions,
    stars,
    repos: user.repositories.totalCount
  },
  calendar: {
    totalContributions: cal.totalContributions,
    weeks
  },
  languages
};

await fs.mkdir(outDir, { recursive: true });
await fs.writeFile(outPath, JSON.stringify(payload, null, 2));
console.log(`Saved GitHub data to ${outPath}`);
