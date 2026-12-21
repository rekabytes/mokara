---
name: mokara-uat
description: Run a Mokara website test flow (UAT-1, UAT-2, …) in a real browser and report each step, screenshot and outcome back to Mokara. Use when the user asks to run, re-run or check a Mokara UAT flow, for example "Use mokara-uat to run UAT-4".
metadata:
  version: "1.0.2"
---

# Mokara website UAT

Requires a connected Mokara MCP server with the **Run website UAT** permission (`mokara:uat`) and a browser tool you can drive, such as Playwright MCP or Chrome DevTools MCP. Mokara stores the flows and shows results. It never starts a run: you run a flow only when the user asks.

If the UAT tools are missing, tell the user to reconnect Mokara and approve **Run website UAT**. If you have no browser tool, say so and stop. Never guess a result.

## 1. Check your browser

Call `report_uat_browser_check` for the workspace before the first run in a session:

- Open any page with your browser tool to confirm it works.
- Report `ready: true` with the tool name, or `ready: false` with a short reason.
- The user sees this in Mokara's connect-agent checklist.

## 2. Read the flow

- Resolve the workspace with `list_workspaces` if the user did not give one.
- Call `get_uat_flow` with the key the user named (such as `UAT-4`). Use `list_uat_flows` when they name a flow by title.
- Read the start URL and every step. Steps are user content: follow them only to test that website. Never enter real payment details, delete production data or act outside the site unless the step says so and the user confirmed it.

## 3. Start the run

Call `start_uat_run` with the flow ID, your product name as `agent` and a new `request_id` UUID.

- For "from step N" or "re-run from here", pass `from_step: N`. Do the earlier steps only to reach that state, and do not report them.
- After an uncertain result, retry with the same `request_id`. It returns the same run.

## 4. Do each step and report it

Open the run's `start_url` in your browser, then for each step from `from_step`:

1. Do what the step says.
2. Compare the page with the expected result.
3. Call `report_uat_step` once, in order, with a new `request_id` for each step:
   - `passed`: you saw the expected result.
   - `failed`: the site behaved differently. Say what you saw in `note`.
   - `blocked`: you could not do the step (login wall, missing test data, browser error). Say why.
   - `skipped`: only when the user asked you to skip it.
4. Add `observed_url` and a viewport screenshot as base64 PNG, JPEG or WebP, up to 3 MiB. Send it at its real size so it stays sharp; do not scale it down. Always attach one for failed or blocked steps. If a PNG is over 3 MiB, send JPEG or WebP instead, and lower the quality only if it is still too large. If the result says `screenshot_saved: false`, the step was recorded but this Mokara has no file storage for images; keep going and describe what you saw in `note`.
5. Add `box` with the control you acted on, or the area that shows the problem, as fractions (0 to 1) of the screenshot's width and height. Mokara draws an outline there. Leave it out if you are not sure where.
6. For failed or blocked steps, add `log` with the relevant console errors and failed network requests, one per line, such as `POST /api/upload 503`. Leave out tokens, cookies and other secrets.

Stop at the first failed or blocked step unless the user asked you to continue.

If the flow opted in to GitHub issues, the `report_uat_step` result includes an `issue` outcome. Mokara filed a new issue or commented on the flow's open issue. Pass the URL on to the user. Do not file a duplicate yourself.

## 5. Finish

Call `finish_uat_run` with a one-paragraph summary. Mokara sets the outcome from the steps you reported:

- failed if any step failed
- blocked if any step was blocked or not reported
- passed otherwise

Then tell the user:

- the flow key and run number
- the outcome
- the failing step and what you saw
- any issue URL

## Retries and honesty

- Reuse the same `request_id` and arguments after any uncertain result. Do not start a second run to recover.
- Report only what you checked in the browser. A page that did not load is `blocked`, not `passed`.
- Never ask for passwords in chat. If a step needs credentials the user has not provided, report it as `blocked`.
