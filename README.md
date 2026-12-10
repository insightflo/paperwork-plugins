# Papercompany Plugins

<p>
  <a href="#license"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue" alt="AGPL-3.0 License" /></a>
  <a href="#license"><img src="https://img.shields.io/badge/commercial_license-available-f59e0b" alt="Commercial license available from InsightFlo" /></a>
</p>

> Repository: <https://github.com/insightflo/paperwork-plugins>

Standalone development workspace for Papercompany/Paperclip plugins.

## Prerequisites

> **Required:** This workspace depends on the [Papercompany runtime](https://github.com/insightflo/paperwork-runtime). Plugin packages here are built against the runtime's plugin SDK and are loaded by the runtime's plugin manager, so the runtime **must be present and runnable** for any plugin in this workspace to build, test, or run. Without it, `pnpm install` / `pnpm build` will fail to resolve the SDK snapshots and plugins cannot be installed.

Runtime repository: <https://github.com/insightflo/paperwork-runtime>

Clone it alongside this workspace (the paths in this README assume this layout):

```sh
git clone https://github.com/insightflo/paperwork-runtime.git ../paperwork-runtime
```

## Scope

Runtime core stays in `../paperwork-runtime`. Plugin packages live here and are installed into a Paperclip runtime via the plugin manager.

Current packages:

- `packages/github-repository-bridge`
- `packages/tool-registry`
- `packages/research-workbench`
- `packages/service-request-bridge`
- `packages/knowledge-base`
- `packages/system-garden`

Note: the former `packages/workflow-engine` plugin has been retired. Workflow
execution now lives in `../paperwork-runtime` core/native services; the
runtime preserves compatibility for the legacy `insightflo.workflow-engine`
plugin key without activating this plugin worker.

## SDK snapshot

This workspace keeps a local SDK/shared snapshot under `.paperwork-sdk/` so plugin packages can build and test without importing runtime source files directly:

- `.paperwork-sdk/plugin-sdk`
- `.paperwork-sdk/shared`

Plugin packages currently reference those snapshots with `file:../../.paperwork-sdk/...` dependencies. For registry deployment, replace those with the published/private-registry versions that match the target runtime.

## Local development

Install and verify:

```sh
pnpm install
pnpm typecheck
pnpm build
pnpm test
```

Install a plugin into a local Paperclip runtime from its source path:

```sh
cd ../paperwork-runtime
pnpm paperclipai plugin install ../paperwork-plugins/packages/research-workbench --local
```

For production deployment, publish plugin packages to npm or a private npm-compatible registry, then install by package name through the runtime plugin manager.

## Contributing

We welcome contributions. Because this project is dual-licensed (AGPL-3.0 + commercial), pull requests require signing [CLA.md](CLA.md) by posting the sign-off comment on your first PR — see [CONTRIBUTING.md](CONTRIBUTING.md) for the CLA sign-off instructions and verification workflow.

## License

[GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`) — free to use, modify, and self-host, including commercially, provided you comply with the AGPL. In practice that means **if you run a modified version as a network service, you must offer its complete source to those users**.

**Commercial license available.** If AGPL copyleft does not fit your product — closed-source redistribution, embedded distribution, or hosted use without publishing your modifications — InsightFlo offers a separate [Commercial License](LICENSE-COMMERCIAL.md). Contact [inflo@insightflo.si](mailto:inflo@insightflo.si).

Copyright 2026 InsightFlo (https://github.com/insightflo/paperwork-plugins)

The vendored SDK snapshots in `.paperwork-sdk/` derive from Paperclip ([paperclipai/paperclip](https://github.com/paperclipai/paperclip)), copyright 2025 Paperclip AI, and remain available under the MIT License — see [NOTICE](NOTICE).
