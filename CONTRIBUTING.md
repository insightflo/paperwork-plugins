# Contributing to paperwork-plugins

Thanks for wanting to contribute! This project is dual-licensed (**AGPL-3.0** for the open-source community, with a separate [Commercial License](./LICENSE-COMMERCIAL.md) available from InsightFlo), so contributions need a Contributor License Agreement before they can be merged.

## Contributor License Agreement (required)

Read [CLA.md](./CLA.md) (v1.0). After opening your first pull request, **post the following exact line as a comment on the pull request** (do not prefill it in the PR description):

```text
I have read the CLA Document and I hereby sign the CLA.
```

A pull request from an unsigned contributor cannot be merged until the `CLA / signature` commit status passes. The CLA keeps copyright with you while granting InsightFlo the right to distribute your work under AGPL-3.0 **and** under a commercial license — without it, the dual-license model would not be possible. Once signed, your signature is recorded on the `cla-signatures` branch and covers subsequent pull requests to this repository. For corporate/entity contributions, email [inflo@insightflo.si](mailto:inflo@insightflo.si) with `[CCLA]` in the subject line.

## Workflow

1. Fork the repository and create a topic branch (`feat/...`, `fix/...`, `docs/...`).
2. Make focused, minimal changes and add or update tests for behavior changes.
3. Run the local verification checks before opening a pull request:

   ```sh
   node scripts/check-public-repo-hygiene.mjs
   pnpm --filter @paperwork/plugin-sdk build
   pnpm typecheck
   pnpm test
   pnpm build
   ```

4. Open a pull request against `main` describing what changed, why, and how you verified it.

## General Rules

- **No secrets or personal paths in the diff.** Run `node scripts/check-public-repo-hygiene.mjs` before pushing.
- **Respect licensing.** Third-party code or dependencies must be compatible with AGPL-3.0 and documented with their original notice in [NOTICE](./NOTICE) where applicable.
- **Security issues** must not be filed in the public issue tracker. Report them privately to [inflo@insightflo.si](mailto:inflo@insightflo.si).
