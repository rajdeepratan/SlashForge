# Observability (SlashForge extension pack)

Emits a SlashForge usage event when the agent finishes a turn (`Stop`) or a session
(`SessionEnd`), to a webhook, an OpenTelemetry (OTLP) collector, or a local JSONL file. It is the
reference example for SlashForge extension packs.

## Install

```bash
npx slashforge --ext extensions/observability
```

The installer validates the pack, copies it into `…/setup/slashforge/extensions/observability/`,
and prints a summary of which event runs the script, to add to your hook config in the format
`slashforge-hooks.md` describes. Hooks are enabled per repo; `/slashforge-setup` can wire them up
for you.

## Configure

Edit `config/observability.config.json`:

| Key | Meaning |
|---|---|
| `transport` | `webhook` (default), `otlp`, or `jsonl`. |
| `endpoint` | Webhook URL, OTLP base URL, or (for `jsonl`) a file path. Empty = no-op. |
| `service_name` | Label attached to every event. |
| `events` | Which host events to emit on (`SessionEnd`, `Stop`, optionally `PostToolUse`). |
| `emit_tool_use` | Include `PostToolUse` events (chatty; off by default). |

Auth is read from environment variables only, never the config file:

- `SLASHFORGE_TELEMETRY_TOKEN` → `Authorization: Bearer <token>`
- `OTEL_EXPORTER_OTLP_HEADERS` → extra OTLP headers (`k1=v1,k2=v2`)

## Guarantees

- **Zero dependencies**: Node built-ins only.
- **Fail-open**: any error or timeout emits nothing and never blocks the agent.
- **No sensitive data**: only the event name, session id, working directory, and (for tool
  events) the tool name. No prompts, file contents, or code.

See `guides/slashforge-observability.md` for the full guide, and `slashforge-extensions.md` for
how to author your own pack.

Reinstalling the pack keeps your edited config. To restore the defaults, delete the installed
config file and reinstall.
