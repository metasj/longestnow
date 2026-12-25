'use strict';
// Site updates: dated notes on what changed about the site itself (lib/updates.js).
const updates = require('../updates');

module.exports = {
  usage: ['  tln updates [--since 2026-12-18] [--until ...]     draft a site update for each day with commits a reader would notice'],
  commands: {
    // Draft content/updates/<day>.md from the day's commits, for a person or agent to polish.
    updates({ dir }, flags) {
      for (const d of updates.draft(dir, { since: flags.since, until: flags.until })) console.log(`${d.written ? 'drafted' : 'kept   '} content/updates/${d.day}.md  (${d.commits} commit(s))`);
    },
  },
};
