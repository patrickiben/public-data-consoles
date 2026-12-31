// The host owns the evidence and the current selection. This view never scores it.
(function (root) {
  'use strict';
  const priority = "__PRIORITY__";
  const rows = __ROWS__.map(([question, meaning, action, followUp, resourceName, resourceUrl], i) =>
    Object.freeze({ metricId: i + 1, question, meaning, action, followUp, resourceName, resourceUrl }));
  const labels = Object.freeze({
    unknown: 'More information needed',
    'not-available': 'More information needed',
    'not-applicable': 'Does not apply here',
    review: 'Worth a closer look',
    triggered: 'Worth a closer look',
    context: 'For background',
    clear: 'For background',
    computed: 'For background'
  });
  function check(id, status, mode) {
    const row = rows[id - 1];
    if (!row || row.metricId !== id) throw new Error('Unrecognized check');
    const prefix = mode === 'practice' ? 'Practice only · ' : mode === 'planning' ? 'For planning · ' : '';
    const message = Object.hasOwn(labels, status) ? labels[status] : labels.unknown;
    return { ...row, status, reading: prefix + message };
  }
  function escape(text) {
    return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  }
  function resource(row, primary) {
    const id = primary ? ' id="resident-resource-' + row.metricId + '" data-focus="resource-' + row.metricId + '"' : '';
    return '<a class="resident-resource"' + id + ' href="' + escape(row.resourceUrl).replaceAll('"', '&quot;') +
      '" referrerpolicy="no-referrer" rel="noreferrer noopener">' + escape(row.resourceName) + '</a>';
  }
  function render(row, heading, detail, open) {
    const id = row.metricId, key = 'resident-' + id;
    return '<div class="resident-check" data-resident-check="' + id + '" id="resident-question-' + id +
      '" tabindex="-1" role="group" aria-label="' + escape(row.question).replaceAll('"', '&quot;') + '">' +
      '<p class="resident-state"><b>Check ' + id + ' of 10</b> · ' + escape(row.reading) + '</p>' +
      heading +
      '<p class="resident-meaning">' + escape(row.meaning) + '</p>' +
      '<div class="resident-action"><ol><li>' + escape(row.action) + '</li><li>' + escape(row.followUp) + '</li></ol>' +
      resource(row, true) + '</div>' +
      '<details class="resident-method" data-keep="' + key + '" data-cr-section="' + key + '"' + (open ? ' open' : '') + '>' +
      '<summary data-focus="' + key + '">How check ' + id + ' works</summary>' + detail + '</details></div>';
  }
  // Print the published wording only. Never copy locations, form answers,
  // search results, links from live feeds, or transient status into this sheet.
  const title = document.title.split(/\s+[\u2014|]\s+|: /)[0];
  function tools(open = false) {
    const jump = '<details class="resident-index" data-keep="resident-index" data-cr-section="resident-index"' +
      (open ? ' open' : '') + '><summary data-focus="resident-index">Find a question</summary><ol>' +
      rows.map(row => '<li><button type="button" id="resident-go-' + row.metricId + '" data-focus="go-' + row.metricId + '" data-resident-go="' + row.metricId +
        '">' + escape(row.question) + '</button></li>').join('') + '</ol></details>';
    const first = priority ? '<p class="resident-first"><strong>' + escape(priority) + '</strong></p>' : '';
    return first + jump + '<div class="resident-tools"><button type="button" id="resident-print" data-focus="resident-print">Print 10 checks</button>' +
      '<span>Includes steps and web addresses. Leaves out your search and current readings.</span></div>';
  }
  function clearSheet() {
    document.documentElement.removeAttribute('data-resident-print');
    document.getElementById('resident-handout')?.remove();
  }
  function add(parent, tag, copy) {
    const child = document.createElement(tag);
    child.textContent = copy;
    parent.append(child);
    return child;
  }
  document.addEventListener('click', event => {
    const jump = event.target?.closest?.('[data-resident-go]');
    if (jump) {
      const card = document.getElementById('resident-question-' + jump.dataset.residentGo);
      if (card) {
        jump.closest('details').open = false;
        card.focus({ preventScroll:true });
        card.scrollIntoView({ block:'start', behavior:'instant' });
      }
      return;
    }
    if (event.target?.id !== 'resident-print') return;
    clearSheet();
    const sheet = add(document.body, 'div', '');
    sheet.id = 'resident-handout';
    const guide = add(sheet, 'div', '');
    add(guide, 'h1', title);
    if (priority) add(guide, 'p', priority).className = 'resident-priority';
    add(guide, 'p', '10 questions, practical steps and resources. Follow current official instructions.');
    for (const row of rows) {
      const card = add(guide, 'div', '');
      add(card, 'h2', row.metricId + '. ' + row.question);
      add(card, 'p', row.meaning);
      const steps = add(card, 'ol', '');
      add(steps, 'li', row.action);
      add(steps, 'li', row.followUp);
      const link = add(card, 'a', row.resourceName);
      link.href = row.resourceUrl;
      link.referrerPolicy = 'no-referrer';
      link.rel = 'noreferrer noopener';
      add(card, 'p', row.resourceUrl);
    }
    document.documentElement.setAttribute('data-resident-print', '');
    try { root.print(); } catch (error) { clearSheet(); throw error; }
  });
  root.addEventListener('afterprint', clearSheet);
  root.ResidentChecks = Object.freeze({ slug: '__SLUG__', check, render, tools, resource });
})(window);
