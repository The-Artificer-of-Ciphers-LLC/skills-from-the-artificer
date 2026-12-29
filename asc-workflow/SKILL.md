---
name: asc-workflow
description: Define, validate, and run repo-local multi-step automations with `asc workflow` and `.asc/workflow.json`. Use this skill when you migrate from lane tools, configure CI pipelines, or orchestrate repeatable `asc` and shell release flows with hooks, conditionals, and sub-workflows.
---

# asc workflow

Use this skill for lane-style automation inside the CLI with:
- `asc workflow run`
- `asc workflow validate`
- `asc workflow list`

This feature works best for deterministic automation that lives in your repository. It is reviewable in pull requests and runs identically locally and in CI.

## Command discovery

- Always use `--help` to confirm flags and subcommands:
  - `asc workflow --help`
  - `asc workflow run --help`
  - `asc workflow validate --help`
  - `asc workflow list --help`

## End-to-end flow

1. Author `.asc/workflow.json`.
2. Validate structure and references:
   - `asc workflow validate`
3. Discover available workflows:
   - `asc workflow list`
   - `asc workflow list --all` (includes private helpers)
4. Preview execution without side effects:
   - `asc workflow run --dry-run beta`
5. Execute with runtime parameters:
   - `asc workflow run beta BUILD_ID:123456789 GROUP_ID:abcdef`
6. Continue a failed run without repeating steps that succeeded:
   - `asc workflow run beta --resume "RUN_ID"` (use the run ID from the JSON result; pass no extra parameters)

## Practical authoring rules

- Keep workflow files in version control.
- Use IDs in step commands where possible for deterministic automation.
- Use `--confirm` for destructive `asc` operations inside steps.
- Validate first, then run a dry-run, and then run the real workflow.
- Keep hooks lightweight and aware of side effects.

## File location and format

- Default path: `.asc/workflow.json`
- Override path: `asc workflow run --file ./path/to/workflow.json <name>`
- The parser supports JSONC comments (`//` and `/* ... */`).

## Output and CI contract

- `stdout`: structured JSON result (`status`, `steps`, durations)
- `stderr`: step command output, hook output, dry-run previews
- `asc workflow validate` always prints JSON and returns a non-zero exit code when invalid.

This contract enables machine-safe checks:

```bash
asc workflow validate | jq -e '.valid == true'
asc workflow run beta BUILD_ID:123 GROUP_ID:xyz | jq -e '.status == "ok"'
```

## Schema (what the feature supports)

Top-level keys:
- `env`: global defaults
- `before_all`: command that runs once before steps
- `after_all`: command that runs once after successful steps
- `error`: command that runs when any failure occurs
- `workflows`: named workflow map

Workflow keys:
- `description`
- `private` (not directly runnable)
- `env`
- `steps`

Step forms:
- String shorthand: `"echo hello"` defines a run step.
- Object with:
  - `run`: shell command
  - `workflow`: call sub-workflow
  - `name`: label for reporting
  - `if`: conditional variable name
  - `with`: environment overrides for workflow-call steps only
  - `outputs`: named values read from the step JSON stdout, for example `{"BUILD_ID": "$.data.id"}`. Requires a `name`. Later steps reference `${steps.<name>.BUILD_ID}`. The runner saves outputs in the run state, so never map a secret.
  - `retry`: `{"max_attempts": 3, "delay": "5s"}`, only for commands that are safe to repeat
  - `timeout`: limit per attempt, for example `"2m"`
- `outputs`, `retry`, and `timeout` work on `run` steps only.

## Runtime params (`KEY:VALUE` / `KEY=VALUE`)

- `asc workflow run <name> [KEY:VALUE ...]` supports both separators:
  - `VERSION:2.1.0`
  - `VERSION=2.1.0`
- If both separators exist, the first separator wins.
- For repeated keys, the last value wins.
- In step commands, reference parameters through shell expansion (`$VAR`).
- Do not put secrets in `.asc/workflow.json`. Pass secrets through CI secrets or environment variables.

## Run-tail flags

`asc workflow run` also accepts core flags after the workflow name:
- `--dry-run`
- `--pretty`
- `--file`
- `--resume`
- `--env-file` (loads `KEY=VALUE` lines; not saved with the run, so pass it again with `--resume`)

Examples:
- `asc workflow run beta --dry-run`
- `asc workflow run beta --file .asc/workflow.json BUILD_ID:123`

## Execution semantics

- `before_all` runs once before step execution.
- `after_all` runs only when all steps succeed.
- `error` runs on failure (step failure or before/after hook failure).
- The runner executes sub-workflows inline as part of the call step.
- The maximum sub-workflow nesting depth is 16.

## Env precedence

Main workflow run:
- `definition.env` < `workflow.env` < CLI parameters

Sub-workflow call step (`"workflow": "...", "with": {...}`):
- sub-workflow `env` defaults
- caller environment (including CLI parameters) overrides defaults
- step `with` overrides all

## Sub-workflows and private workflows

- Use `"workflow": "<name>"` to call helper workflows.
- Use `"private": true` for helper-only workflows.
- Private workflows:
  - cannot run directly
  - accept calls from other workflows
  - remain hidden from `asc workflow list` unless you pass `--all`
- Validation catches unknown workflow references and cyclic references.

## Conditionals (`if`)

- Add `"if": "VAR_NAME"` on a step.
- The step runs only if `VAR_NAME` is truthy.
- Truthy values: `1`, `true`, `yes`, `y`, `on` (case-insensitive).
- Resolution order for `if` lookup:
  1. merged workflow environment and parameters
  2. `os.Getenv(VAR_NAME)`

## Dry-run behavior

- `asc workflow run --dry-run <name>` does not execute commands.
- It prints previews to `stderr`.
- Dry-run mode shows raw commands without environment expansion, which helps prevent secret leakage in previews.

## Shell behavior

- Run steps use `bash -o pipefail -c` when bash is available.
- The runner falls back to `sh -c` when bash is unavailable.
- Pipelines therefore fail correctly in most CI shells when bash exists.

## Example `.asc/workflow.json`

```json
{
  "env": {
    "APP_ID": "123456789",
    "VERSION": "1.0.0"
  },
  "before_all": "asc auth status",
  "after_all": "echo workflow_done",
  "error": "echo workflow_failed",
  "workflows": {
    "beta": {
      "description": "Distribute a build to a TestFlight group and notify",
      "env": {
        "GROUP_ID": ""
      },
      "steps": [
        {
          "name": "list_builds",
          "run": "asc builds list --app $APP_ID --sort -uploadedDate --limit 5"
        },
        {
          "name": "list_groups",
          "run": "asc testflight groups list --app $APP_ID --limit 20"
        },
        {
          "name": "add_build_to_group",
          "if": "BUILD_ID",
          "run": "asc builds add-groups --build-id $BUILD_ID --group $GROUP_ID"
        },
        {
          "name": "notify",
          "if": "SLACK_WEBHOOK",
          "run": "echo sent_release_notice"
        }
      ]
    },
    "release": {
      "description": "Submit a version for App Store review",
      "steps": [
        {
          "workflow": "sync-metadata",
          "with": {
            "METADATA_DIR": "./metadata"
          }
        },
        {
          "name": "submit",
          "run": "asc review submit --app $APP_ID --version $VERSION --build-id $BUILD_ID --confirm"
        }
      ]
    },
    "sync-metadata": {
      "private": true,
      "description": "Private helper workflow (callable only via workflow steps)",
      "steps": [
        {
          "name": "migrate_validate",
          "run": "echo METADATA_DIR_is_$METADATA_DIR"
        }
      ]
    }
  }
}
```

## Useful invocations

```bash
# Validate and fail CI on invalid file
asc workflow validate | jq -e '.valid == true'

# Show discoverable workflows
asc workflow list --pretty

# Include private helpers
asc workflow list --all --pretty

# Preview a real run
asc workflow run --dry-run beta BUILD_ID:123 GROUP_ID:grp_abc

# Run with params and assert success
asc workflow run beta BUILD_ID:123 GROUP_ID:grp_abc | jq -e '.status == "ok"'
```
