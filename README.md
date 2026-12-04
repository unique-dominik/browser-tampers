# browser-tampers

Tampermonkey userscripts that tweak the sites I use every day.

| Script | What it does |
| --- | --- |
| [github-actions-search](github-actions-search.user.js) | Loads all workflows and adds a filter box to the GitHub Actions sidebar |
| [github-actions-rerun-failed](github-actions-rerun-failed.user.js) | Adds a re-run button to failed Actions checks on pull requests; needs a token with Actions: write, set via the Tampermonkey menu |

## Install

Read the script first, then open its raw URL pinned to a commit SHA and let Tampermonkey install it:

```
https://raw.githubusercontent.com/unique-dominik/browser-tampers/<commit-sha>/<script>.user.js
```

Scripts ship without `@updateURL`/`@downloadURL`, so nothing updates on its own. To upgrade, review the diff and install the new SHA.

## **Insecure** development install
<details>
<summary>Unpinned install from main (insecure, not recommended)</summary>

Tracks `main`; whatever lands there runs in your browser.

1. Open a raw link in the browser that has Tampermonkey:
   - [github-actions-search.user.js](https://raw.githubusercontent.com/unique-dominik/browser-tampers/main/github-actions-search.user.js)
   - [github-actions-rerun-failed.user.js](https://raw.githubusercontent.com/unique-dominik/browser-tampers/main/github-actions-rerun-failed.user.js)
2. Tampermonkey opens its install page; click **Install**.
   Alternatively: Tampermonkey dashboard → **Utilities** → **Import from URL** → paste the link.
3. For the rerun script: Tampermonkey menu → **Set GitHub token** (Actions: write).
4. Turn on auto-update:
   - Per script: dashboard → script → **Settings** → **Updates**: tick **Check for updates** and confirm the **Update URL** is the raw `main` link above.

Updates install only when `@version` is higher than the installed one, so every change on `main` bumps `@version`.

</details>
