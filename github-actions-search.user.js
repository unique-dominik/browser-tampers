// ==UserScript==
// @name        Github-Actions-Search
// @version     2.0.0
// @description Make github actions list usable with search
// @match       https://github.com/*
// @grant       none
// ==/UserScript==

(function () {
  'use strict';

  const BOX_ID = 'gh-actions-search';
  const cache = {};

  // "/owner/repo" on the actions list and workflow pages, null elsewhere (e.g. run pages)
  function currentRepo() {
    const match = location.pathname.match(/^\/([^/]+)\/([^/]+)\/actions(\/workflows\/.+)?\/?$/);
    return match && `/${match[1]}/${match[2]}`;
  }

  // Same endpoint the sidebar's "Show more" button uses (50 workflows per page)
  async function fetchPage(repo, page) {
    const res = await fetch(`${repo}/actions/_workflows?page=${page}&sort=default`, {
      headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'GitHub-Verified-Fetch': 'true' },
    });
    if (!res.ok) throw new Error(`Failed to load workflows: ${res.status}`);
    return (await res.json()).payload.workflowsSidebarRoute;
  }

  function loadAllWorkflows(repo) {
    cache[repo] ??= (async () => {
      const first = await fetchPage(repo, 1);
      const pages = Math.ceil(first.totalCount / (first.workflows.length || 1));
      const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => fetchPage(repo, i + 2)));
      return [first, ...rest].flatMap((p) => p.workflows);
    })().catch((error) => {
      delete cache[repo];
      throw error;
    });
    return cache[repo];
  }

  function workflowUrl(repo, workflow) {
    return `${repo}/actions/workflows/${workflow.path.replace(/^(\.github\/workflows|dynamic)\//, '')}`;
  }

  function workflowsSection() {
    const nav = document.querySelector('nav[aria-label="Workflows"]');
    return [...(nav?.querySelectorAll('[data-component="Sidebar.Section"]') ?? [])].find(
      (section) => section.querySelector('h2')?.textContent.trim() === 'Workflows'
    );
  }

  // Clone a native sidebar item so results look like the real list
  function renderItem(template, repo, workflow) {
    const item = template.cloneNode(true);
    item.querySelectorAll('[role="tooltip"], button').forEach((el) => el.remove());
    const link = item.querySelector('a');
    link.href = workflowUrl(repo, workflow);
    link.removeAttribute('id');
    link.removeAttribute('aria-current');
    item.querySelector('[data-sidebar-collapse-content]').textContent = workflow.name;
    return item;
  }

  function inject() {
    const repo = currentRepo();
    const section = workflowsSection();
    const template = section?.querySelector('[data-component="Sidebar.Item"]');
    if (!repo || !template || document.getElementById(BOX_ID)) return;

    const box = document.createElement('div');
    box.id = BOX_ID;
    box.className = 'px-2 py-2';
    box.innerHTML = `
      <input type="search" class="form-control input-sm width-full" autocomplete="off" spellcheck="false"
             aria-label="Filter workflows" placeholder="Loading workflows…">
      <div class="color-fg-muted f6 px-2 pt-2" hidden></div>
      <div></div>
    `;
    const [input, status, results] = box.children;
    section.parentElement.insertBefore(box, section);

    let workflows = [];
    let matches = [];

    function filter() {
      const terms = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      const native = workflowsSection();
      if (native) native.style.display = terms.length ? 'none' : '';
      results.replaceChildren();
      status.hidden = !terms.length;
      if (!terms.length) return;

      matches = workflows.filter((wf) => terms.every((t) => `${wf.name} ${wf.path}`.toLowerCase().includes(t)));
      results.append(...matches.map((wf) => renderItem(template, repo, wf)));
      status.textContent = `${matches.length} of ${workflows.length} workflows`;
    }

    input.addEventListener('input', filter);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && matches[0]) location.assign(workflowUrl(repo, matches[0]));
      if (event.key === 'Escape') {
        input.value = '';
        filter();
      }
    });

    if (document.activeElement === document.body) input.focus({ preventScroll: true });

    loadAllWorkflows(repo).then(
      (all) => {
        workflows = all;
        input.placeholder = `Filter ${all.length} workflows`;
        filter();
      },
      (error) => {
        console.error(error);
        input.placeholder = 'Could not load workflows';
      }
    );
  }

  // Ctrl/Cmd+F focuses the filter; pressing it again inside the filter opens the browser search
  document.addEventListener('keydown', (event) => {
    const input = document.querySelector(`#${BOX_ID} input`);
    if (!input || document.activeElement === input || event.key !== 'f' || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    input.focus();
    input.select();
  });

  // GitHub navigates without full page loads and renders the sidebar with React, so re-check on DOM changes
  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      inject();
    });
  }).observe(document.body, { childList: true, subtree: true });
  inject();
})();
