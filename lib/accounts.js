'use strict';
// Accounts: a name, an optional password, some roles, and a quiet tally of points.
//
// Points are bookkeeping. They are never shown on a page; the account page shows them
// to their owner. Their one job today is to decide who counts as an editor.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { readJson, paths } = require('./core');

const POINTS = { account: 10, password: 3, comment: 3, visit: 1 };
const EDITOR_AT = 10; // points at which an account becomes an editor without being named one

// What each role may do. Every account is a member; "editor" is also earned automatically at EDITOR_AT points.
const GRANTS = {
  member: ['see-drafts'],   // every account: drafts are hidden from the public site, not from people with a name
  editor: ['edit-wiki'],
  author: ['write-posts'],
  reviewer: ['queue', 'moderate'],
  admin: ['edit-wiki', 'see-drafts', 'write-posts', 'queue', 'moderate', 'people'],
};

function capabilities(user) {
  if (!user) return [];
  const roles = new Set(['member', ...(user.roles || [])]);
  if (user.points >= EDITOR_AT) roles.add('editor');
  return [...new Set([...roles].flatMap(role => GRANTS[role] || []))];
}

const can = (user, what) => capabilities(user).includes(what);

const NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{1,23}$/;
const now = () => new Date().toISOString();

function hashPassword(password, salt = crypto.randomBytes(8).toString('hex')) {
  return { salt, hash: crypto.scryptSync(password, salt, 32).toString('hex') };
}

function openAccounts(dir) {
  const file = path.join(paths(dir).data, 'users.json');
  const load = () => readJson(file, {});
  const save = users => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(users, null, 1));
  };
  // Read, change one account, write. Returns the changed account, or undefined if there is none.
  const change = (name, fn) => {
    const users = load();
    const user = users[String(name).toLowerCase()];
    if (user) { fn(user); save(users); }
    return user;
  };

  return {
    get: name => load()[String(name).toLowerCase()],
    list: () => Object.values(load()),

    create(name, { password, roles = [] } = {}) {
      if (!NAME.test(name)) throw new Error('names are 2 to 24 letters, digits, - or _');
      const users = load();
      if (users[name.toLowerCase()]) throw new Error('that name is taken');
      const user = { name, roles, points: POINTS.account, created: now() };
      if (password) { user.pass = hashPassword(password); user.points += POINTS.password; }
      users[name.toLowerCase()] = user;
      save(users);
      return user;
    },

    verify(name, password) {
      const user = this.get(name);
      return !!user && !!user.pass && !!password && hashPassword(password, user.pass.salt).hash === user.pass.hash;
    },

    setPassword: (name, password) => change(name, user => {
      if (!user.pass) user.points += POINTS.password; // only the first password earns points
      user.pass = hashPassword(password);
    }),
    setRoles: (name, roles) => change(name, user => { user.roles = roles; }),
    award: (name, points) => change(name, user => { user.points += points; }),
    signedIn: name => change(name, user => { user.lastLogin = now(); }),
    seen: name => change(name, user => { user.seen = now(); }),
  };
}

module.exports = { openAccounts, capabilities, can, POINTS, EDITOR_AT };
