// Feedback: "Feedback welcome!" in the sidebar opens a small box over the page. A reader writes a line
// and sends it without leaving. The note goes to the Tally Worker on the live site, or to the local
// service, with the page's address, the time, and the reader's nym (theme/nym.js). See lib/feedback.js and docs/glossary.md, "Feedback".
(function () {
  'use strict';
  var root = document.documentElement;
  var opener = document.getElementById('feedback-open');
  if (!opener || !window.fetch) return;

  var SITE = new URL('../', document.currentScript.src);
  var endpoint = root.dataset.tally
    ? new URL('feedback', new URL(root.dataset.tally))
    : new URL('api/feedback', new URL(root.dataset.service || '.', SITE));
  var nym = window.tlnNym;
  var name = function () { return nym ? nym.sign('') : ''; };

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    for (var k in attrs || {}) node.setAttribute(k, attrs[k]);
    if (text != null) node.textContent = text;
    return node;
  }

  var dialog = el('dialog', { id: 'feedback', 'aria-label': 'Feedback' });
  var form = el('form', { method: 'dialog' });
  var text = el('textarea', { name: 'text', rows: '4', maxlength: '2000', placeholder: 'What works, what doesn\u2019t, what you\u2019d like to see\u2026', 'aria-label': 'Your feedback' });
  var trap = el('input', { name: 'website', tabindex: '-1', autocomplete: 'off', 'class': 'hp', 'aria-hidden': 'true' });
  var send = el('button', { type: 'submit', value: 'send' }, 'Send');
  var cancel = el('button', { type: 'button', 'class': 'cancel' }, 'Close');
  var status = el('span', { 'class': 'status', role: 'status' });
  var row = el('p', { 'class': 'row' });
  row.appendChild(send); row.appendChild(cancel); row.appendChild(status);
  form.appendChild(text); form.appendChild(trap); form.appendChild(row);
  dialog.appendChild(form);
  document.body.appendChild(dialog);

  opener.addEventListener('click', function (e) {
    e.preventDefault();
    var offered = dialog.querySelector('.nym-invite');
    if (offered) offered.remove();
    status.textContent = name() ? 'from ' + name() : '';
    send.disabled = false;
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
    text.focus();
  });
  cancel.addEventListener('click', function () { dialog.close ? dialog.close() : dialog.removeAttribute('open'); });
  dialog.addEventListener('click', function (e) { if (e.target === dialog) cancel.click(); });   // a click outside the box

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!text.value.trim()) { status.textContent = 'Write something first.'; return; }
    send.disabled = true; status.textContent = 'Sending\u2026';
    fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },   // a plain body needs no preflight across origins
      body: JSON.stringify({ page: location.pathname, text: text.value, name: name(), website: trap.value })
    }).then(function (res) { return res.json().then(function (j) { if (!res.ok) throw new Error(j.error || 'not accepted'); }); })
      .then(function () {
        text.value = ''; status.textContent = 'Thank you!';
        if (nym && nym.did('', dialog)) return;   // an invitation to keep a name: leave the box open for it
        setTimeout(function () { if (dialog.open) cancel.click(); }, 1200);
      }, function (err) { send.disabled = false; status.textContent = 'Not sent: ' + err.message + '.'; });
  });
})();
