import { Platform } from './platforms';
import { RuleSettings } from './storage';

// Builds the JavaScript that runs inside the website before it loads.
// It does three jobs (and reports the current URL so the app can restore it):
//  1. Adds a <style> tag with every enabled rule's CSS.
//  2. Watches the URL (these sites change pages without reloading) and
//     bounces you off blocked pages.
//  3. Hides ads and suggested posts by looking for their label text.

export function buildInjectedScript(platform: Platform, enabled: RuleSettings): string {
  const rules = platform.rules.filter((r) => enabled[r.id] ?? r.defaultOn);

  const config = {
    home: platform.home,
    css: rules.map((r) => r.css ?? '').join('\n'),
    blockedPaths: rules.flatMap((r) => r.blockedPaths ?? []),
    redirects: rules.flatMap((r) => r.redirects ?? []),
    hideByText: rules.flatMap((r) => r.hideByText ?? []),
    singleVideo: rules.find((r) => r.singleVideo)?.singleVideo ?? null,
  };

  return `
(function () {
  if (window.__reelfree) return;
  window.__reelfree = true;
  var cfg = ${JSON.stringify(config)};

  function post(msg) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg));
  }

  // 1. CSS
  function addStyle() {
    if (!cfg.css || document.getElementById('reelfree-style')) return;
    var s = document.createElement('style');
    s.id = 'reelfree-style';
    s.textContent = cfg.css;
    (document.head || document.documentElement).appendChild(s);
  }

  // 2. URL watching
  var allowedPath = null; // the last page we let you stay on
  function test(pattern, path) { return new RegExp(pattern).test(path); }

  // Tell the app which page we're on, so it can reopen here next time.
  var lastReported = null;
  function reportUrl() {
    if (location.href === lastReported) return;
    lastReported = location.href;
    post({ type: 'url', url: location.href });
  }

  function checkUrl() {
    var path = location.pathname;
    document.documentElement.setAttribute('data-rf-path', path);
    if (path === allowedPath) return reportUrl();

    for (var i = 0; i < cfg.redirects.length; i++) {
      var m = path.match(new RegExp(cfg.redirects[i].from));
      if (m) {
        location.replace(cfg.redirects[i].to.replace('$1', m[1] || ''));
        return;
      }
    }

    for (var j = 0; j < cfg.blockedPaths.length; j++) {
      if (test(cfg.blockedPaths[j], path)) return bounce(path);
    }

    // One video at a time: video -> different video gets bounced.
    if (cfg.singleVideo && allowedPath &&
        test(cfg.singleVideo, path) && test(cfg.singleVideo, allowedPath)) {
      return bounce(path);
    }

    allowedPath = path;
    reportUrl();
  }

  function bounce(path) {
    post({ type: 'blocked', path: path });
    if (allowedPath) history.back();
    else location.replace(cfg.home);
  }

  // These sites use pushState to change pages, so hook it.
  ['pushState', 'replaceState'].forEach(function (fn) {
    var orig = history[fn];
    history[fn] = function () {
      var out = orig.apply(this, arguments);
      setTimeout(checkUrl, 0);
      return out;
    };
  });
  window.addEventListener('popstate', checkUrl);

  // 3. Hide ads / suggested posts by their label
  function hideByText() {
    for (var i = 0; i < cfg.hideByText.length; i++) {
      var rule = cfg.hideByText[i];
      var boxes = document.querySelectorAll(rule.selector + ':not([data-rf-checked])');
      for (var k = 0; k < boxes.length; k++) {
        var box = boxes[k];
        var spans = box.querySelectorAll('span, a, div[dir]');
        for (var n = 0; n < spans.length; n++) {
          var t = (spans[n].textContent || '').trim();
          if (t && rule.texts.indexOf(t) !== -1) { box.style.display = 'none'; break; }
        }
        // Posts load their label late, so only mark as checked once there's real content.
        if (box.textContent && box.textContent.length > 40) box.setAttribute('data-rf-checked', '1');
      }
    }
  }

  var queued = false;
  function onMutate() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      addStyle();
      hideByText();
    });
  }

  function start() {
    addStyle();
    checkUrl();
    hideByText();
    new MutationObserver(onMutate).observe(document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  addStyle();
  checkUrl();
  setInterval(checkUrl, 500); // backup in case a site changes the URL some other way
})();
true;
`;
}
