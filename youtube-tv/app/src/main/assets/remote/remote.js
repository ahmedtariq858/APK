/* Runs inside the YouTube page before its own code. */
(function () {
  'use strict';
  var page = window.wrappedJSObject;

  // Old TV chips decode only H.264 in hardware. Without this, YouTube may pick
  // VP9, which the processor is too slow for.
  function tooHeavy(type) {
    return /webm|vp0?[89]|av01/i.test(String(type));
  }
  if (page.MediaSource) {
    page.MediaSource.isTypeSupported = exportFunction(function (type) {
      return !tooHeavy(type) && MediaSource.isTypeSupported(String(type));
    }, page);
  }
  var canPlay = HTMLMediaElement.prototype.canPlayType;
  page.HTMLMediaElement.prototype.canPlayType = exportFunction(function (type) {
    return tooHeavy(type) ? '' : canPlay.call(this, String(type));
  }, page);

  // Android 4.4 has no Bangla font. These fonts join the families that YouTube
  // uses, for Bangla letters only.
  ['400', '700'].forEach(function (weight) {
    fetch(browser.runtime.getURL('bengali-' + weight + '.woff2')).then(function (reply) {
      return reply.arrayBuffer();
    }).then(function (data) {
      ['Roboto', 'YouTube Sans', 'YouTube Sans TV'].forEach(function (family) {
        var font = new FontFace(family, data.slice(0), {
          weight: weight, unicodeRange: 'U+0951-0952, U+0964-0965, U+0980-09FE, U+200C-200D, U+20B9, U+25CC'
        });
        document.fonts.add(font);
        font.load();
      });
    });
  });

  // The app sends the remote's play, pause and seek buttons as F5 to F9.
  var actions = {
    F5: function (v) { if (v.paused) v.play(); else v.pause(); },
    F6: function (v) { v.play(); },
    F7: function (v) { v.pause(); },
    F8: function (v) { v.currentTime = Math.max(0, v.currentTime - 10); },
    F9: function (v) { v.currentTime = Math.min(v.duration || 0, v.currentTime + 10); }
  };
  function currentVideo() {
    var all = Array.prototype.slice.call(document.querySelectorAll('video'));
    var loaded = all.filter(function (v) { return v.readyState > 0; });
    return loaded.filter(function (v) { return !v.paused; })[0] || loaded[0];
  }
  window.addEventListener('keydown', function (e) {
    var action = actions[e.key];
    if (!action) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    var video = currentVideo();
    if (video) action(video);
  }, true);
})();
