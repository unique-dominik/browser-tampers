// ==UserScript==
// @name        Github-Actions-Rerun-Failed
// @version     1.0.0
// @description Adds a re-run button to failed GitHub Actions checks on pull requests
// @match       https://github.com/*
// @grant       GM_xmlhttpRequest
// @grant       GM_getValue
// @grant       GM_setValue
// @grant       GM_registerMenuCommand
// @connect     api.github.com
// ==/UserScript==

(function () {
  'use strict';

  const JOB = /^\/([^/]+)\/([^/]+)\/actions\/runs\/\d+\/job\/(\d+)/;
  const FAILED = /Fail(ing|ed) after/i;
  const MARK = 'tm-rerun-failed';

  function askToken() {
    const token = prompt('GitHub token with Actions: write') ?? '';
    GM_setValue('token', token.trim());
    return token.trim();
  }

  GM_registerMenuCommand('Set GitHub token', askToken);

  function rerun([, owner, repo, job], btn) {
    const token = GM_getValue('token') || askToken();
    if (!token) return;
    btn.disabled = true;
    btn.textContent = '…';
    GM_xmlhttpRequest({
      method: 'POST',
      url: `https://api.github.com/repos/${owner}/${repo}/actions/jobs/${job}/rerun`,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      onload: (res) => {
        if (res.status === 201) {
          btn.textContent = '✓';
          return;
        }
        let message = `${res.status}`;
        try {
          message = JSON.parse(res.responseText).message ?? message;
        } catch {}
        btn.textContent = '✗';
        btn.title = message;
        btn.disabled = false;
      },
      onerror: () => {
        btn.textContent = '✗';
        btn.disabled = false;
      },
    });
  }

  function failedRow(link) {
    let row = link.parentElement;
    while (row && row !== document.body && !FAILED.test(row.textContent)) row = row.parentElement;
    if (!row || row === document.body) return null;
    const jobs = new Set([...row.querySelectorAll('a[href*="/job/"]')].map((a) => a.pathname.match(JOB)?.[3]));
    return jobs.size === 1 ? row : null;
  }

  function scan() {
    for (const link of document.querySelectorAll('a[href*="/actions/runs/"][href*="/job/"]')) {
      const match = link.pathname.match(JOB);
      const row = match && failedRow(link);
      if (!row || row.querySelector(`.${MARK}`)) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `${MARK} btn btn-sm ml-2`;
      btn.textContent = '↻ Re-run';
      btn.title = 'Re-run this job';
      btn.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        rerun(match, btn);
      });
      link.after(btn);
    }
  }

  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      scan();
    });
  }).observe(document.body, { childList: true, subtree: true });
  scan();
})();
