import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

const REPO_ROOT = join(import.meta.dirname, "..");
const WORKFLOW_PATH = join(REPO_ROOT, ".github/workflows/cla.yml");
const CLA_MODULE_PATH = join(REPO_ROOT, ".github/scripts/cla-core.mjs");
const CHECKOUT_PIN = "actions/checkout@fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09";
const GITHUB_SCRIPT_PIN = "actions/github-script@ed597411d8f924073f98dfc5c65a23a2325f34cd";
const SIGN_PHRASE = "I have read the CLA Document and I hereby sign the CLA.";

const cla = await import(pathToFileURL(CLA_MODULE_PATH).href);
const httpErr = (status) => Object.assign(new Error(`HTTP ${status}`), { status });
const b64Json = (value) => Buffer.from(JSON.stringify(value), "utf8").toString("base64");

function extractBlockScalar(text, key) {
  const lines = text.split(/\r?\n/);
  const re = new RegExp(`^(\\s*)${key}:\\s*\\|\\s*$`);
  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(re);
    if (!match) continue;
    const baseIndent = match[1].length;
    const collected = [];
    for (let j = i + 1; j < lines.length; j += 1) {
      const next = lines[j];
      if (next.trim() && next.length - next.trimStart().length <= baseIndent) break;
      collected.push(next);
    }
    return collected.join("\n");
  }
  throw new Error(`Missing block scalar ${key}`);
}

function makeHarness({ pr, commits = [], comments = [], ledger = null, branchExists = true }) {
  const state = {
    ledger,
    ledgerSha: ledger ? "ledger-sha-initial" : null,
    branchCreated: false,
    statuses: [],
    createdComments: [],
    updatedComments: [],
    fileWrites: [],
    refs: [],
  };
  const rest = {
    pulls: { get: async () => ({ data: pr }), listCommits: async () => ({ data: commits }) },
    issues: {
      listComments: async () => ({ data: comments }),
      createComment: async (input) => {
        state.createdComments.push(input);
        return { data: { id: 900 + state.createdComments.length } };
      },
      updateComment: async (input) => {
        state.updatedComments.push(input);
        return { data: { id: input.comment_id } };
      },
    },
    repos: {
      getContent: async () => {
        if (!state.ledger) throw httpErr(404);
        return { data: { sha: state.ledgerSha, content: b64Json(state.ledger) } };
      },
      createOrUpdateFileContents: async (input) => {
        state.fileWrites.push(input);
        state.ledger = JSON.parse(Buffer.from(input.content, "base64").toString("utf8"));
        state.ledgerSha = `ledger-sha-${state.fileWrites.length}`;
        return { data: { content: { sha: state.ledgerSha }, commit: { sha: "write-commit" } } };
      },
      createCommitStatus: async (input) => {
        state.statuses.push(input);
        return { data: {} };
      },
    },
    git: {
      getRef: async () => {
        if (branchExists || state.branchCreated) return { data: { object: { sha: "branch-sha" } } };
        throw httpErr(404);
      },
      createBlob: async (input) => {
        state.ledger = JSON.parse(input.content);
        return { data: { sha: "blob-sha" } };
      },
      createTree: async () => ({ data: { sha: "tree-sha" } }),
      createCommit: async () => ({ data: { sha: "orphan-commit-sha" } }),
      createRef: async (input) => {
        state.refs.push(input);
        state.branchCreated = true;
        return { data: {} };
      },
    },
  };
  const github = {
    rest,
    paginate: async (method) =>
      method === rest.pulls.listCommits ? commits : method === rest.issues.listComments ? comments : [],
  };
  return { github, state };
}

test("CLA workflow enforces pinned Node 24 actions, PR-scoped concurrency, and trusted default_branch checkout", () => {
  const text = readFileSync(WORKFLOW_PATH, "utf8");
  const topKeys = new Set(Array.from(text.matchAll(/^([A-Za-z_][A-Za-z0-9_-]*):(?:\s|$)/gm), (m) => m[1]));
  for (const key of ["name", "on", "permissions", "jobs"]) assert.equal(topKeys.has(key), true);
  assert.equal(topKeys.has("concurrency"), false);

  assert.equal(text.includes("group: cla-${{ github.event.pull_request.number || github.event.issue.number }}"), true);
  assert.equal(text.includes("cancel-in-progress: false"), true);
  assert.equal(text.includes("ref: ${{ github.event.repository.default_branch }}"), true);
  assert.equal(text.includes("persist-credentials: false"), true);
  assert.equal(text.includes("sparse-checkout-cone-mode: false"), true);
  assert.equal(/refs\/pull\/|github\.event\.pull_request\.head/.test(text), false);

  const uses = Array.from(text.matchAll(/^\s*uses:\s*([^\s#]+)/gm), (m) => m[1]);
  assert.deepEqual(uses, [CHECKOUT_PIN, GITHUB_SCRIPT_PIN]);

  const script = extractBlockScalar(text, "script");
  assert.equal(script.includes("${{ github.event."), false);
  assert.equal(script.includes("pathToFileURL"), true);
  assert.equal(script.includes("GITHUB_WORKSPACE"), true);
  assert.equal(/import\(['"]\.\//.test(script), false);
});

test("cla-core.mjs validates comment matching, numeric IDs, exemptions, unlinked commits without PII, and bot lookup", () => {
  assert.equal(cla.SIGN_PHRASE, SIGN_PHRASE);
  assert.equal(cla.STATUS_CONTEXT, "CLA / signature");
  assert.equal(cla.isExactSignComment(SIGN_PHRASE), true);
  assert.equal(cla.isExactSignComment(SIGN_PHRASE.slice(0, -1)), true);
  assert.equal(cla.isExactSignComment(`> ${SIGN_PHRASE}`), false);
  assert.equal(cla.isExactSignComment(`\`${SIGN_PHRASE}\``), false);
  assert.equal(cla.isRecheckComment(" ReChEcK\n"), true);
  assert.equal(cla.normalizeUserId("123"), 123);
  assert.equal(cla.normalizeUserId("0"), null);
  assert.equal(cla.isExemptUser({ login: "insightflo", type: "User" }, ["insightflo"]), true);
  assert.equal(cla.isExemptUser({ login: "dependabot[bot]", type: "User" }, ["insightflo"]), true);
  assert.equal(cla.isExemptUser({ login: "external", type: "User" }, ["insightflo"]), false);

  const author = { id: "100", login: "author", type: "User" };
  const collected = cla.collectPrContributors({
    pr: { user: author },
    commits: [
      { sha: "aaaaaaa1111111", author },
      { sha: "bbbbbbb2222222", author: null, commit: { author: { email: "leak@example.com" } } },
      { sha: "ccccccc3333333", author: { id: 1, login: "insightflo", type: "User" } },
    ],
    allowlist: ["insightflo"],
  });
  assert.deepEqual(collected.contributors.map((c) => c.id), [100]);
  assert.deepEqual(collected.unlinkedCommits, ["bbbbbbb"]);
  assert.equal(JSON.stringify(collected).includes("leak@example.com"), false);

  const ledger = { version: 1, signatures: [{ id: "100", login: "old-name" }] };
  assert.equal(cla.isContributorSigned({ id: 100, login: "new-name" }, ledger), true);
  assert.equal(cla.isContributorSigned({ id: 101, login: "old-name" }, ledger), false);

  const spoof = { id: 10, body: cla.CLA_COMMENT_MARKER, user: { login: "attacker", type: "User" } };
  const bot = { id: 11, body: cla.CLA_COMMENT_MARKER, user: { login: "github-actions[bot]", type: "Bot" } };
  assert.equal(cla.findBotClaComment([spoof, bot])?.id, 11);
  assert.equal(cla.findBotClaComment([spoof]), null);
});

test("saveLedgerWithCas handles 422 createRef race and 409 reload retry", async () => {
  let createRefCalls = 0;
  const createCalls = [];
  const raceRes = await cla.saveLedgerWithCas({
    owner: "insightflo",
    repo: "paperwork-plugins",
    newSignatures: [{ id: 100, login: "author" }],
    github: {
      rest: {
        repos: {
          getContent: async () => { throw httpErr(404); },
          createOrUpdateFileContents: async (input) => {
            createCalls.push(input);
            return { data: { content: { sha: "file-sha" }, commit: { sha: "file-commit" } } };
          },
        },
        git: {
          getRef: async () => (createRefCalls === 0 ? Promise.reject(httpErr(404)) : { data: { object: { sha: "b" } } }),
          createBlob: async () => ({ data: { sha: "blob-sha" } }),
          createTree: async () => ({ data: { sha: "tree-sha" } }),
          createCommit: async () => ({ data: { sha: "orphan-commit" } }),
          createRef: async () => { createRefCalls += 1; throw httpErr(422); },
        },
      },
    },
  });
  assert.equal(createRefCalls, 1);
  assert.equal(createCalls.length, 1);
  assert.equal(Object.hasOwn(createCalls[0], "sha"), false);
  assert.equal(raceRes.ledger.signatures[0].id, 100);

  let getCount = 0;
  const updateCalls = [];
  const retryRes = await cla.saveLedgerWithCas({
    owner: "insightflo",
    repo: "paperwork-plugins",
    newSignatures: [{ id: 100, login: "author" }],
    github: {
      rest: {
        repos: {
          getContent: async () => {
            getCount += 1;
            return { data: { sha: getCount === 1 ? "sha-old" : "sha-new", content: b64Json({ version: 1, signatures: [] }) } };
          },
          createOrUpdateFileContents: async (input) => {
            updateCalls.push(input);
            if (updateCalls.length === 1) throw httpErr(409);
            return { data: { content: { sha: "sha-written" }, commit: { sha: "commit-written" } } };
          },
        },
        git: { getRef: async () => ({ data: {} }) },
      },
    },
  });
  assert.equal(getCount, 2);
  assert.deepEqual(updateCalls.map((c) => c.sha), ["sha-old", "sha-new"]);
  assert.equal(retryRes.ledger.signatures[0].id, 100);
});

test("runClaCheck end-to-end scenarios enforce commit status without core.setFailed or PII leaks", async () => {
  const claText = "# CLA\n\n**Version:** 1.0\n";
  const externalUser = { id: 100, login: "external-author", type: "User" };
  const failed = [];
  const core = { info: () => {}, warning: () => {}, setFailed: (m) => failed.push(String(m)) };
  const repo = { owner: "insightflo", repo: "paperwork-plugins" };

  const internalPr = { number: 1, user: { id: 1, login: "insightflo", type: "User" }, head: { sha: "h1" } };
  const h1 = makeHarness({ pr: internalPr, commits: [{ sha: "1111111", author: internalPr.user }] });
  const r1 = await cla.runClaCheck({ github: h1.github, context: { repo, payload: { pull_request: internalPr } }, core, claText, config: { allowlist: "insightflo" } });
  assert.equal(r1.state, "success");
  assert.equal(h1.state.createdComments.length, 0);

  const extPr = { number: 2, user: externalUser, head: { sha: "h2" } };
  const h2 = makeHarness({
    pr: extPr,
    commits: [{ sha: "aaaaaaa111", author: externalUser }, { sha: "abcdef1234", author: null, commit: { author: { email: "secret@example.com" } } }],
    comments: [{ id: 21, body: SIGN_PHRASE, user: { id: 200, login: "bystander", type: "User" } }],
  });
  const r2 = await cla.runClaCheck({ github: h2.github, context: { repo, payload: { pull_request: extPr } }, core, claText, config: { allowlist: "insightflo" } });
  assert.equal(r2.state, "failure");
  assert.equal(h2.state.fileWrites.length, 0);
  assert.equal(h2.state.createdComments[0].body.includes("abcdef1"), true);
  assert.equal(h2.state.createdComments[0].body.includes("secret@example.com"), false);

  const recheckPr = { number: 4, user: externalUser, head: { sha: "h4" } };
  const h4 = makeHarness({
    pr: recheckPr,
    commits: [{ sha: "ccccccc111", author: externalUser }],
    comments: [
      { id: 55, body: `${cla.CLA_COMMENT_MARKER}\nold`, user: { id: 999, login: "github-actions[bot]", type: "Bot" } },
      { id: 54, body: `${cla.CLA_COMMENT_MARKER}\nspoof`, user: { id: 200, login: "attacker", type: "User" } },
      { id: 56, body: SIGN_PHRASE, created_at: "2026-12-10T02:00:00Z", user: externalUser },
    ],
    branchExists: false,
  });
  const r4 = await cla.runClaCheck({ github: h4.github, context: { repo, payload: { issue: { number: 4 } } }, core, claText, config: { allowlist: "insightflo" } });
  assert.equal(r4.state, "success");
  assert.equal(h4.state.refs[0].ref, "refs/heads/cla-signatures");
  assert.equal(h4.state.updatedComments[0].comment_id, 55);

  const renamedPr = { number: 5, user: { id: 100, login: "renamed-author", type: "User" }, head: { sha: "h5" } };
  const h5 = makeHarness({
    pr: renamedPr,
    commits: [{ sha: "ddddddd111", author: renamedPr.user }],
    ledger: { version: 1, signatures: [{ id: 100, login: "external-author", prNumber: 4 }] },
  });
  const r5 = await cla.runClaCheck({ github: h5.github, context: { repo, payload: { pull_request: renamedPr } }, core, claText, config: { allowlist: "insightflo" } });
  assert.equal(r5.state, "success");
  assert.equal(h5.state.createdComments.length, 0);
  assert.equal(failed.length, 0);
});
