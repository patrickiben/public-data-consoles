// The host owns the evidence and the current selection. This view never scores it.
(function (root) {
  'use strict';
  const rows = __ROWS__.map(([question, meaning, action], i) =>
    Object.freeze({ metricId: i + 1, question, meaning, action }));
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
  function render(row, heading, detail, open) {
    const id = row.metricId, key = 'resident-' + id;
    return '<div class="resident-check" data-resident-check="' + id + '">' +
      '<p class="resident-state"><b>Check ' + id + ' of 10</b> · ' + escape(row.reading) + '</p>' +
      heading +
      '<p class="resident-meaning">' + escape(row.meaning) + '</p>' +
      '<p class="resident-action"><strong>What you can do</strong> <span>' + escape(row.action) + '</span></p>' +
      '<details class="resident-method" data-keep="' + key + '" data-cr-section="' + key + '"' + (open ? ' open' : '') + '>' +
      '<summary data-focus="' + key + '">How check ' + id + ' works</summary>' + detail + '</details></div>';
  }
  // Print the published wording only. Never copy locations, form answers,
  // search results, links from live feeds, or transient status into this sheet.
  const title = document.title.split(/\s+[\u2014|]\s+|: /)[0];
  function tools() {
    return '<div class="resident-tools"><button type="button" id="resident-print" data-focus="resident-print">Print 10 checks</button>' +
      '<span>Questions and steps only. Leaves out your search and current readings.</span></div>';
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
    if (event.target?.id !== 'resident-print') return;
    clearSheet();
    const sheet = add(document.body, 'div', '');
    sheet.id = 'resident-handout';
    for (const start of [0, 5]) {
      const half = add(sheet, 'div', '');
      add(half, 'h1', title);
      add(half, 'p', 'Checks ' + (start + 1) + ' to ' + (start + 5) + ' of 10  ·  Planning guide  ·  Follow current official instructions.');
      for (const row of rows.slice(start, start + 5)) {
        const card = add(half, 'div', '');
        add(card, 'h2', row.metricId + '. ' + row.question);
        add(card, 'p', row.meaning);
        add(card, 'p', row.action);
      }
    }
    document.documentElement.setAttribute('data-resident-print', '');
    try { root.print(); } catch (error) { clearSheet(); throw error; }
  });
  root.addEventListener('afterprint', clearSheet);
  root.ResidentChecks = Object.freeze({ slug: '__SLUG__', check, render, tools });
})(window);
