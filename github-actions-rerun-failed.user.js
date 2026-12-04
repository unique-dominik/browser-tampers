// ==UserScript==
// @name        Github-Actions-Rerun-Failed
// @version     2.0.0
// @description Adds a re-run button to failed GitHub Actions checks on pull requests
// @match       https://github.com/*
// @grant       none
// ==/UserScript==

(function () {
  'use strict';

  const JOB = /^\/([^/]+)\/([^/]+)\/actions\/runs\/\d+\/job\/(\d+)/;
  const FAILED = /Fail(ing|ed) after/i;
  const MARK = 'tm-rerun-failed';

  async function findRerunForm(jobPath, jobId) {
    const page = await fetch(jobPath, { credentials: 'same-origin' });
    if (!page.ok) throw new Error(`Job page: ${page.status}`);
    const doc = new DOMParser().parseFromString(await page.text(), 'text/html');
    return [...doc.querySelectorAll('form[action*="rerun"], form[action*="rerequest"]')].find(
      (form) => form.getAttribute('action').includes(jobId) || [...form.elements].some((el) => el.value === jobId)
    );
  }

  async function rerun(jobPath, jobId, btn) {
    btn.disabled = true;
    btn.textContent = '…';
    try {
      const form = await findRerunForm(jobPath, jobId);
      if (!form) throw new Error('No re-run form for this job (run still in progress or no write access?)');
      const res = await fetch(form.getAttribute('action'), {
        method: 'POST',
        body: new FormData(form),
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error(`Re-run: ${res.status}`);
      btn.textContent = '✓';
    } catch (error) {
      btn.textContent = '✗';
      btn.title = error.message;
      btn.disabled = false;
    }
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
        rerun(match[0], match[3], btn);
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
