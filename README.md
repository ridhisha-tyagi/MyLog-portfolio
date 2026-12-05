# MyLog interactive portfolio

An interactive frontend prototype of MyLog, a development memory and project management workspace for solo builders. This standalone portfolio project uses fictional data and browser-local interactions.

Repository: [ridhisha-tyagi/MyLog-portfolio](https://github.com/ridhisha-tyagi/MyLog-portfolio).

## Run

Use Node 22.12+ or Node 24. Run `npm install`, then `npm run dev` and open `http://127.0.0.1:3000`. Run `npm run build` to generate `dist/`, or `npm run preview` to inspect that build. `npm test` checks browser storage, project isolation, search indexing, walkthrough progress states, all three sample journeys, and the local request boundary.

## Explore

Start with **Northstar Launch · Marketing Website** (marked **Start here**) or explore **Patchwork CLI · Local Repo Audit Tool** and **RelayDesk · Team Support Inbox**. Each workspace ships mid-project with a 5-step guided journey and visible session outcome: inspect blockers or ADRs, compare agent completion claims against test results, resume interrupted sessions or promote bugs into tasks, review pending proposals before they alter your plan, and prepare next-session handoff exports. You can also ask Lilly questions about MyLog, what you are currently viewing, or draft reviewable updates; create additional workspaces from starter templates; import/export JSON; and reset the experience anytime.

Use “Explore sign-in” to inspect the existing email access screens. Any fictional email and password can illustrate sign-in. Signup and password recovery provide an example link in the simulated inbox bar. There is no real account or email delivery. Passwords are never stored or transmitted. Do not enter personal information.

Project edits are saved under `mylog-portfolio-v1` in this browser's local storage. If storage is unavailable, changes last only for the current visit. This is local convenience storage, not authentication or secure private storage. Reset experience clears only this prototype's project data. Checkpoints remain session-only.

## Boundaries

The frontend request adapter has no network fallback. GitHub, Codex, AI, email delivery, test results and status sharing are explicitly simulated. No real provider authorization or public sharing link is created. Google Fonts is the only optional external page asset. The copy contains no service credentials, runtime database, original Git metadata or desktop installers.

## Verification

Production build and automated tests (`npm test`) verify local storage persistence, workspace isolation, session `reported_work` search, honest completed-vs-skipped walkthrough tracking, all three sample journeys (preserving earlier failing evidence and keeping owner acceptance separate), and keyboard/dialog contracts. Live backend and provider behavior are outside this portfolio's scope. Browser QA can be repeated with `scripts/browser-check.mjs` using a locally available Playwright Core module and browser executable through `PLAYWRIGHT_MODULE_PATH` and `BROWSER_PATH`.

## Hosting

Deploy `dist/` to Cloudflare Workers (`wrangler.jsonc` configures Workers Static Assets with `"not_found_handling": "single-page-application"` and `public/_headers`), Cloudflare Pages (build command `npm run build`, output directory `dist`), or any static host configured to serve `index.html` for non-asset routes. `.node-version` and `engines.node` pin Node `22.12.0+` for Vite 8. For deployment under a path prefix, configure Vite's base and the application's root-relative routes first. Website hosting is separate from this public source repository.
