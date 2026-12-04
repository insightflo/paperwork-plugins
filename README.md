# Papercompany Plugins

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
pnpm paperclipai plugin install /Users/kwak/Projects/ai/papercompany/paperwork-plugins/packages/research-workbench --local
```

For production deployment, publish plugin packages to npm or a private npm-compatible registry, then install by package name through the runtime plugin manager.

## License

AGPL-3.0-only. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
