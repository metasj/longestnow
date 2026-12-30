'use strict';
// The Sitemap: every page a visitor may find, at /sitemap.xml (lib/sitemap.js).
module.exports = {
  order: 950,   // after every page is in place
  copy({ dir, folder }) { require('../sitemap').write(dir, folder); },
};
