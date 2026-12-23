'use strict';
// Pages the service draws itself: the ones that need to know who is asking.
// Everything a reader sees comes from the static build instead.
const { esc, sha, urlOf } = require('./core');
const { diff } = require('./ops');

const when = iso => String(iso || '').slice(0, 16).replace('T', ' ') || 'never';

function frame(title, html) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="/assets/style.css">
</head>
<body>
<div class="service">
<p class="back"><a href="/">← The Longest Now</a></p>
<h1>${esc(title)}</h1>
${html}
</div>
</body>
</html>`;
}

const message = (title, html) => frame(title, `<p>${html}</p>`);

// ---- writing: new page, edit page, drafts ----

function newPage({ mayWritePosts, error = '', title = '' }) {
  return frame('Start a page', `
${error ? `<p class="notice">${esc(error)}</p>` : ''}
<form method="post" class="edit">
<label>Title <input name="title" value="${esc(title)}" required autofocus></label>
<p>
<label class="inline"><input type="radio" name="type" value="note" ${mayWritePosts ? '' : 'checked'}> A wiki page, live at once and open to other editors</label><br>
${mayWritePosts ? '<label class="inline"><input type="radio" name="type" value="post" checked> A blog post, kept as a draft until you publish it</label>' : ''}
</p>
<button>Begin writing</button>
</form>`);
}

function editPage({ page, user, rights, error = '' }) {
  if (rights === 'none') {
    return frame(`Edit: ${page.title}`, '<p>Editing takes a name and nothing more. Give one in the box at the side of any page, and then come back here.</p>');
  }
  const direct = rights === 'direct';
  const isDraft = page.status !== 'published';
  const explain = direct
    ? (isDraft ? 'This is a draft: only editors can see it until it is published.' : 'Your change is live as soon as you save.')
    : 'Your change will wait in the review queue, where an editor can accept it.';
  return frame(`${direct ? 'Edit' : 'Suggest an edit'}: ${page.title}`, `
${error ? `<p class="notice">${esc(error)}</p>` : ''}
<p class="quiet">${explain}</p>
<form method="post" class="edit">
<input type="hidden" name="base" value="${sha(page.body)}">
${direct ? `<label>Title <input name="title" value="${esc(page.title)}" required></label>
<p class="quiet">Changing the title changes the address too; the old address keeps working.</p>` : ''}
<textarea name="body" rows="24" spellcheck="true">${esc(page.body.replace(/^\n+/, ''))}</textarea>
${page.body.trim() ? '<label>What changed <input name="summary" maxlength="120"></label>' : ''}
<p>
<button name="action" value="save">${direct ? (isDraft ? 'Save draft' : 'Save') : 'Send for review'}</button>
${direct && isDraft ? '<button name="action" value="publish">Publish</button>' : ''}
<a href="${isDraft ? '/preview/' : '/'}${urlOf(page)}">Cancel</a>
</p>
</form>
<p class="quiet">Links are written [[Page title]]. A heading that ends in {manual} marks a section that LLM gardeners leave alone.</p>`);
}

function drafts({ pages }) {
  const rows = pages.map(p => `<li><a href="/preview/${urlOf(p)}">${esc(p.title)}</a>
<span class="ctx">${p.author ? `by ${esc(p.author)}, ` : ''}last touched ${esc(p.updated || p.date)}</span> · <a href="/edit/${urlOf(p)}">edit</a></li>`);
  return frame('Drafts', `<p class="quiet">Posts that are written but not yet published. Editors can read them; no one else can.</p>
<ul class="plain">${rows.join('') || '<li>No drafts at the moment.</li>'}</ul>
<p><a href="/new">Start a page</a></p>`);
}

// ---- the review queue ----

function queue({ vault, user, mayModerate }) {
  const titleOf = id => esc((vault.posts.find(p => p.id === id) || {}).title || id);
  const bodyOf = id => (vault.posts.find(p => p.id === id) || { body: '' }).body.trim();
  const form = (what, item, buttons, extra = '') => `<form method="post" action="/queue/act">
<input type="hidden" name="what" value="${what}"><input type="hidden" name="post" value="${esc(item.post)}"><input type="hidden" name="id" value="${esc(item.id)}">
${extra}${buttons.map(([value, label]) => `<button name="action" value="${value}">${label}</button>`).join(' ')}
</form>`;
  const textBox = item => `<textarea name="body" rows="3">${esc(item.body)}</textarea>`;
  const section = (heading, items, empty) => `<h2>${heading}</h2><ol class="queue">${items.join('') || `<li>${empty}</li>`}</ol>`;

  const comments = Object.values(vault.comments).flat();
  const held = comments.filter(c => c.status === 'pending').map(c => `<li>
<p><b>${esc(c.author)}</b> on <i>${titleOf(c.post)}</i> · ${when(c.date)}</p>
${form('comments', c, [['approve', 'Approve'], ['save', 'Save text'], ['spam', 'Spam']], textBox(c))}</li>`);
  const suggested = Object.values(vault.suggestions).flat().filter(s => s.status === 'pending').map(s => `<li>
<p><b>${esc(s.author)}</b> on <i>${titleOf(s.post)}</i>${s.summary ? ': ' + esc(s.summary) : ''} <span class="ctx">butler: ${esc(s.butler || 'unparsed')}</span></p>
<pre class="diff">${esc(diff(bodyOf(s.post), s.body).join('\n')) || 'no change'}</pre>
${form('suggestions', s, [['apply', 'Apply'], ['reject', 'Reject']])}</li>`);
  const published = comments.filter(c => c.status === 'approved').map(c => `<li>
<p><b>${esc(c.author)}</b> on <i>${titleOf(c.post)}</i></p>
${form('comments', c, [['save', 'Save text'], ['delete', 'Delete']], textBox(c))}</li>`);

  return frame('Review queue', [
    section(`Comments held (${held.length})`, held, 'Nothing waiting.'),
    section(`Suggested edits (${suggested.length})`, suggested, 'Nothing waiting.'),
    mayModerate ? section('Published comments', published, 'None.') : '',
  ].join('\n'));
}

// ---- people, and one's own account ----

function people({ users, showLogins }) {
  const by = field => [...users].sort((a, b) => String(b[field] || '').localeCompare(String(a[field] || '')));
  const rows = (showLogins ? by('lastLogin') : by('created')).slice(0, 100).map(u => `<tr>
<td>${esc(u.name)}</td><td>${when(u.created)}</td>
${showLogins ? `<td>${when(u.lastLogin)}</td><td>${when(u.seen)}</td>` : ''}
<td>${esc((u.roles || []).join(', '))}</td><td>${u.pass ? 'yes' : ''}</td></tr>`);
  return frame('People', `
<p class="quiet">${showLogins ? 'Ordered by most recent sign-in.' : 'Ordered by when each account was made, newest first.'}
<a href="/people${showLogins ? '' : '?logins=1'}">${showLogins ? 'Hide sign-ins' : 'Show recent sign-ins'}</a></p>
<table class="people"><tr><th>Name</th><th>Joined</th>${showLogins ? '<th>Last sign-in</th><th>Last seen</th>' : ''}<th>Roles</th><th>Password</th></tr>
${rows.join('\n')}</table>`);
}

function account({ user, abilities, error = '' }) {
  return frame(`Account: ${user.name}`, `
${error ? `<p class="notice">${esc(error)}</p>` : ''}
<p>Joined ${when(user.created)}. ${abilities.includes('edit-wiki') ? 'You can edit wiki pages and read drafts.' : 'You can comment and suggest edits.'}
${(user.roles || []).length ? `Roles: ${esc(user.roles.join(', '))}.` : ''}</p>
<form method="post" class="edit">
<label>${user.pass ? 'Change your password' : 'Add a password, so you can sign in from another device'} <input type="password" name="password" minlength="6" required></label>
<button>Save password</button>
</form>
<p class="quiet">Points: ${user.points}</p>`);
}

module.exports = { frame, message, newPage, editPage, drafts, queue, people, account };
