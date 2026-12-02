# MyLog interactive portfolio

An interactive frontend prototype of MyLog, a development memory and project management workspace for solo builders. This standalone portfolio project uses fictional data and browser-local interactions.

Repository: [ridhisha-tyagi/MyLog-portfolio](https://github.com/ridhisha-tyagi/MyLog-portfolio).

## Run

Use Node 22.12+ or Node 24. Run `npm install`, then `npm run dev` and open `http://127.0.0.1:3100`. Run `npm run build` to generate `dist/`, or `npm run preview` to inspect that build. `npm test` checks browser storage, project isolation and the local request boundary.

## Explore

Open Pocket Ledger from the workspace list. Edit its brief, scope and tasks; inspect a reported completion that conflicts with test evidence; record decisions and meeting notes; review documentation changes; schedule in-app reminders; export a handoff; and try the local sharing, recovery and capture scenarios in Utilities. You can create additional workspaces, rename or delete them, and reset the experience from the portfolio bar.

Use “Explore sign-in” to inspect the existing email access screens. Any fictional email and password can illustrate sign-in. Signup and password recovery provide an example link in the simulated inbox bar. There is no real account or email delivery. Passwords are never stored or transmitted. Do not enter personal information.

Project edits are saved under `mylog-portfolio-v1` in this browser's local storage. If storage is unavailable, changes last only for the current visit. This is local convenience storage, not authentication or secure private storage. Reset experience clears only this prototype's project data. Checkpoints remain session-only.

## Boundaries

The frontend request adapter has no network fallback. GitHub, Codex, AI, email delivery, test results and status sharing are explicitly simulated. No real provider authorization or public sharing link is created. Google Fonts is the only optional external page asset. The copy contains no service credentials, runtime database, original Git metadata or desktop installers.

## Verification

Production build and three automated storage/isolation tests passed. A screenshot-free Edge walkthrough passed all six workspace sections at 1366 and 390 pixels, project creation and reload persistence, simulated sign-in, and keyboard dismissal of the reset dialog. It observed no JavaScript errors or API network requests. Live backend and provider behavior are outside this portfolio's scope. Browser QA can be repeated with `scripts/browser-check.mjs` using a locally available Playwright Core module and browser executable through `PLAYWRIGHT_MODULE_PATH` and `BROWSER_PATH`.

## Hosting

Deploy `dist/` to a static host. Configure all non-asset routes to serve `index.html` for the email screens; `_redirects` is included for hosts supporting that format. For deployment under a path prefix, configure Vite's base and the application's root-relative routes first. Website hosting is separate from this public source repository.

### Cloudflare Pages

This repository is ready for a Git-connected Cloudflare Pages deployment. The root `.node-version` selects Node 24 for the build. No secrets, API keys, database, or runtime environment variables are required.

1. Push this repository, including `.node-version`, to GitHub.
2. In Cloudflare, open **Workers & Pages > Create application > Pages > Connect to Git** and select `ridhisha-tyagi/MyLog-portfolio`.
3. Use the following build settings:

   | Setting | Value |
   | --- | --- |
   | Project name | `mylog-portfolio` (or another available name) |
   | Production branch | `main` |
   | Framework preset | React (Vite) |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Root directory | Leave blank (repository root) |

4. Select **Save and Deploy**. Cloudflare installs dependencies and builds the site; do not commit `node_modules/` or `dist/`.
5. Open the returned `pages.dev` URL. Check the workspace, open `/sign-in` directly, and refresh that page to verify routing. Make a workspace edit and reload to verify browser-local persistence.

Vite copies `public/_redirects` into `dist/_redirects`, which serves `index.html` for application routes such as `/sign-in` and `/reset-password`. Deploy this as a **Pages** project; it does not need a Worker entry point or a Wrangler deploy command. Future pushes to `main` trigger production deployments.

For a manual upload instead, run `npm ci` and `npm run build`, then upload the contents of `dist/` to a new Pages Direct Upload project.

Data remains local to each browser and origin. Moving from localhost to `pages.dev`, or from `pages.dev` to a custom domain, starts separate browser storage. Sign-in, AI, email and integrations remain simulated after deployment.

References: [Cloudflare Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/), [build settings](https://developers.cloudflare.com/pages/configuration/build-configuration/), and [Node version selection](https://developers.cloudflare.com/pages/configuration/build-image/).
