// The pattern maker: turn the dials, watch the backdrop change, keep the one you like.
// The drawing is made by patterns.js, the same code the build uses, so nothing here can differ from what is published.
(function () {
  'use strict';
  var SITE = new URL('../', document.currentScript.src); // the site's root, worked out from where this file was served

  function start() {
    var tool = document.getElementById('pattern-tool');
    if (!tool || tool.dataset.ready || !window.TLNPatterns) return;
    tool.dataset.ready = 'yes';

    var form = tool.querySelector('.pattern-controls');
    var art = tool.querySelector('.pattern-art'), preview = tool.querySelector('.pattern-preview');
    var how = tool.querySelector('.pattern-how'), status = tool.querySelector('.pattern-status');
    var save = tool.querySelector('.pattern-save');
    var current = null;

    function settings() {
      return { kind: form.kind.value, seed: form.seed.value, density: form.density.value, sway: form.sway.value, weight: form.weight.value };
    }

    function draw() {
      current = window.TLNPatterns.make(settings());
      art.style.backgroundImage = "url('data:image/svg+xml," + encodeURIComponent(current.svg) + "')";
      preview.className = 'pattern-preview paper-' + form.paper.value;
      how.textContent = '';
      how.appendChild(document.createTextNode('To use it, save the drawing as '));
      how.appendChild(code(current.name));
      how.appendChild(document.createTextNode(' in the media folder, and put these two lines in a page’s header: '));
      how.appendChild(code('paper: ' + form.paper.value));
      how.appendChild(document.createTextNode(' and '));
      how.appendChild(code('banner: ' + current.name));
      how.appendChild(document.createTextNode('.'));
      status.textContent = '';
    }
    function code(text) { var c = document.createElement('code'); c.textContent = text; return c; }

    // Each kind begins from its own default: the paper made with it, and that paper's settings.
    function begin(kind) {
      var papers = window.TLNPatterns.PAPERS;
      Object.keys(papers).forEach(function (paper) {
        if (papers[paper].kind !== kind) return;
        form.paper.value = paper;
        ['seed', 'density', 'sway', 'weight'].forEach(function (dial) { form[dial].value = papers[paper][dial]; });
      });
    }

    form.addEventListener('input', function (e) { if (e.target === form.kind) begin(form.kind.value); draw(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    tool.querySelector('.reseed').addEventListener('click', function () { form.seed.value = Math.floor(Math.random() * 100000); draw(); });

    tool.querySelector('.pattern-copy').addEventListener('click', function () {
      if (!navigator.clipboard) { status.textContent = 'Copying is not available here.'; return; }
      navigator.clipboard.writeText(current.svg).then(
        function () { status.textContent = 'Copied: ' + current.name + ', ' + Math.round(current.svg.length / 1024) + ' kB of SVG.'; },
        function () { status.textContent = 'Copying was refused by the browser.'; });
    });

    // Where the site's service is running and the visitor has a name, the drawing can be kept directly.
    // Only the settings are sent; the service draws it again itself.
    var service = new URL(document.documentElement.dataset.service || '.', SITE);
    fetch(new URL('api/visit', service), { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
      .then(function (res) { return res.json(); })
      .then(function (reply) { save.hidden = !(reply.user && reply.user.can.indexOf('edit-wiki') >= 0); }, function () {});
    save.addEventListener('click', function () {
      fetch(new URL('api/pattern', service), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(settings()) })
        .then(function (res) { return res.json(); })
        .then(function (reply) { status.textContent = reply.name ? 'Kept as ' + reply.name + '.' : 'Not kept: ' + (reply.error || 'unknown reason') + '.'; },
          function () { status.textContent = 'Not kept: the service could not be reached.'; });
    });

    draw();
  }

  window.TLNPatternTool = { start: start };
  start();
})();
