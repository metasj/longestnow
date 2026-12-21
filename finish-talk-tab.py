# Finishes the thumb-index change in tln/theme/site.js: keeps the Comments tab's glyph and word
# when it opens, closes, or the page re-inits. Safe to run twice (it does nothing the second time).
# Run from ~/Work/longestnow/tln:  python3 /path/to/finish-talk-tab.py
p = 'theme/site.js'; s = open(p).read()
old = """  tab.addEventListener('click', function () {
    var open = root.classList.toggle('talk-in');
    tabWord.textContent = open ? 'Close' : 'Comments';
    tabGlyph.textContent = open ? '\\u00d7' : '\\u201c';
    settle();
  });"""
new = """  function talkIn(open) {
    root.classList.toggle('talk-in', open);
    tabWord.textContent = open ? 'Close' : 'Comments';
    tabGlyph.textContent = open ? '\\u00d7' : '\\u201c';
  }
  tab.addEventListener('click', function () { talkIn(!root.classList.contains('talk-in')); settle(); });"""
if old in s:
    s = s.replace(old, new)
    s = s.replace("root.classList.remove('talk-in'); tab.textContent = 'Comments';", "talkIn(false);")
    open(p, 'w').write(s); print('applied')
else:
    print('already applied' if 'function talkIn' in s else 'site.js has changed: apply by hand')
