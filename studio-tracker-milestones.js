(function (root) {
  'use strict';
  const messages = {
    started: ['Started', 'Your Erthdot project has started.'],
    halfway: ['50%', 'Your Erthdot project is 50% complete.'],
    threequarters: ['75%', 'Your Erthdot project is 75% complete.'],
    complete: ['100% - Project complete', 'Your Erthdot project is complete.']
  };
  function canShare(p) {
    return !!(p && p.published === true && typeof p.clientUid === 'string' && p.clientUid.trim());
  }
  function milestone(p) {
    if (!canShare(p) || !Number.isInteger(p.progress) || p.progress < 0 || p.progress > 100) return null;
    if (p.status === 'complete') return p.progress === 100 ? 'complete' : null;
    if (!['active','review'].includes(p.status)) return null;
    if (p.progress === 75) return 'threequarters';
    if (p.progress === 50) return 'halfway';
    return p.progress === 0 && p.status === 'active' ? 'started' : null;
  }
  function draft(p, selected, link) {
    if (!canShare(p) || (selected && selected !== milestone(p))) return null;
    const text = selected ? messages[selected][1] : 'Your private Erthdot project tracker is ready.';
    return 'https://wa.me/?text=' + encodeURIComponent(text + '\nSign in to view your project: ' + link);
  }
  const api = { canShare, milestone, draft, label: key => messages[key]?.[0] || '' };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.trackerMilestones = api;
})(globalThis);
