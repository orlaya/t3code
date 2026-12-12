# Tweaks V2

A personal fork of T3 Code, a GUI for coding agents: a Node server wraps provider CLIs (Claude Code, Codex and others) and serves the web UI, which the Electron desktop app wraps.

It has one user, on a Mac, using the desktop app in English. It is not kept in sync with upstream and nothing here is going to be submitted there. Change or delete whatever gets in the way.

Upstream's own version of this file is [AGENTS.t3.md](AGENTS.t3.md). It's for reference only, its rules don't apply here.

## Ignore unless asked

- Mobile (`apps/mobile`, `apps/mobile-nitro`), the marketing site, Windows and Linux. Don't break the typecheck, but don't build features for them.
- Translations. Write plain English with no translation wrappers. Leave existing wrappers alone. The translation lint rule is off.
- Other providers. Claude Code is my primary sub (Codex and Antigravity ares used occassionally so don't break those)
- Upstream's process: PRs, changelogs, evals, scenarios, before/after screenshots, `docs/user`.
- File length limits and `//!` module comments. This is mostly someone else's code.

## Live data

These are real databases, possibly in use right now. Never start a server against them, open them read-write or clean them up:

- `~/.t3-tweaks-v2`: this app, installed
- `~/.t3-tweaked`: the old fork
- `~/.t3`: upstream's T3 Code

Dev has its own copy in `.t3/` inside this repo, which is gitignored.

Everything that keeps this app separate from upstream (name, bundle ID, data folders, link schemes) is in [appIdentity.ts](packages/shared/src/appIdentity.ts). Use it, never hardcode `.t3` or `t3code://`.

## Running things

- `vp i`: install
- `vp run dev:desktop`: the Electron app
- `vp run dev`: the same thing in a browser
- `vp run dist:desktop:dmg:arm64`: build the app into `release/`

The user is probably talking to you through one of these apps, so:

- Never kill by name or pattern (`pkill -f`, `pgrep | kill`). Only kill a PID you started, or the owner of your port from `lsof -nP -iTCP:<port> -sTCP:LISTEN` once `lsof -a -p <pid> -d cwd` confirms it belongs to this repo.
- Don't leave dev servers running after you're done.
- Never set `VITE_HTTP_URL` or `VITE_WS_URL`.

More in [00_development.md](docs/operations/00_development.md).

## Verifying

- Run `vp fmt`, `vp run typecheck` and `vp run lint`, plus any tests near what you changed: `vp test run <files>` from the package's folder.
- No new lint warnings: anything your change adds counts as a failure. Existing warnings can stay. If a rule is genuinely no use here, turn it off in `vite.config.ts` rather than living with it.
- If you only changed `.css` files, `vp fmt` is enough: typecheck and lint don't read CSS. Tailwind classes in `.tsx` still need lint.
- Don't write UI tests.
- Only add a test for logic that's easy to get wrong, or where a bug could lose or mix up data. Keep it small. No new tests is normal.
- If a change breaks an existing test, update it. If it covers something we've removed, delete it.
- Don't run the whole test suite or `vp run check:changed` unless asked.
- `apps/server/src/cli/invocation.test.ts` and `triage.test.ts` fail on a Mac because of its symlinked temp folder. They pass with `TMPDIR=/private/tmp`.
- `GitVcsDriverCore.test.ts` "runs background Git in its own lane…" is a known failure, left alone until it causes a real problem.
- I don't have playwright installed, and this fork is just for me, so those tests can be ignored.

## Where code lives

- `apps/server`: WebSocket server, orchestration (`Orchestrator` → `EventSink` → `EffectWorker`), providers, checkpoints
- `apps/web`: the React UI
- `apps/desktop`: the Electron shell around it
- `packages/contracts`: the types and schemas sent between server and UI. No runtime logic.
- `packages/shared`: shared utilities, imported by subpath, no barrel
- `packages/client-runtime`: client connection and state
- `.repos/`: read-only copies of libraries we use. Effect's guide is `.repos/effect/LLMS.md`.

Read the matching doc before a bigger change in that area:

- Vocabulary and architecture: [00_glossary.md](docs/internals/00_glossary.md), [01_architecture.md](docs/internals/01_architecture.md)
- Server code and Effect: [02_effect-services.md](docs/internals/02_effect-services.md)
- Providers: [03_providers.md](docs/internals/03_providers.md)
- Connection and sync: [09_connection-runtime.md](docs/internals/09_connection-runtime.md)
- Web UI and styles: [10_web-ui.md](docs/internals/10_web-ui.md)
- Anything else: [docs/internals](docs/internals)

## Taste

- Find the smallest model that makes the right behaviour unsurprising. Don't keep complexity just because it's already there, and don't add machinery because it looks impressive.
- Performance matters: no constantly repainting animations, and don't send more over the WebSocket than the UI needs.
- Provider quirks stay in the provider adapters. Orchestration stays pure and the UI stays dumb.
- Server features are Effect services with thin transport handlers.
- Use the components in `apps/web/src/components/ui` as they are, and add a variant instead of restyling one.
- Derive in render and act in handlers. React effects are only for syncing with something outside React.
- Inferred types over annotations. No `any`.
- Comment only what the code can't show, in 1 to 4 lines, no `//!` module comments, no jsdoc on anything exported.
- Markdown looks exactly the same in my messages as in responses. Style changes go to both, no overrides for one side.
- A way in needs a way out: if you can close, hide or snooze something, you can undo it.
- File length don't pile it on, but don't bother splitting what is already there.
