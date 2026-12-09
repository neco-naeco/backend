# Deferred features job — progress (branch main)

Goal: add deferred (not wired) feature code over 7 days so GitHub Insights shows daily additions.

## Rules (user decisions, 2026-11-14)
- Total additions over 7 days: 5000–5500 lines (GitHub additions, all files incl. this doc). Code target ~720 lines/day.
- Location: `src/deferred/<feature>/`. Never imported from anywhere outside `src/deferred/`. No `@Entity`, no `*.entity.ts`, no Nest `@Module`/`@Controller`/`@Injectable` registration, no migrations.
- No tests (`*.spec.ts`) for deferred code.
- One day per user trigger ("Day N 진행"). Commit directly to main; several commits per day are fine. No push unless asked.
- Verification per day: `pnpm typecheck`, `pnpm lint` on `src/deferred`, `grep` that nothing outside `src/deferred` imports it.

## Plan
| Day | Feature | Folder | Status |
|---|---|---|---|
| 1 | Game replay timeline builder | `src/deferred/replay` | done 2026-11-14 |
| 2 | Score and rating calculator | `src/deferred/ranking` | done 2026-11-16 |
| 3 | Profile statistics aggregator | `src/deferred/profile-stats` | done 2026-11-22 |
| 4 | Achievement rule engine | `src/deferred/achievements` | pending |
| 5 | WebSocket / submission rate limiter | `src/deferred/rate-limit` | pending |
| 6 | Hint cooldown and penalty policy | `src/deferred/hint-policy` | pending |
| 7 | Reconnection session recovery helper | `src/deferred/reconnection` | pending |

## Log
- 2026-11-14 Day 1: replay, 721 code lines (Sonnet). Verified typecheck, eslint src/deferred, no outside imports. No runtime tests by design.
- 2026-11-16 Day 2: ranking, 728 code lines (Sonnet). Same checks passed. Assumed `HintUsageInput` (no hint entity exists).
- Additions so far: measure with `git diff --shortstat 8187c8e HEAD`. Target total 5000–5500 after Day 7 (~720 code lines/day).
- When adding a feature, also add its row to `src/deferred/README.md` (orchestrator, docs commit).

- 2026-11-22 Day 3: profile-stats, 707 code lines (Sonnet). Same checks passed. Executions have no language field; breakdown uses runtimeFailureCode.

## Next
- Day 4: achievements, brief like Day 3, target 700–740 lines.
