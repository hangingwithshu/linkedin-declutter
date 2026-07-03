(function () {
  var FEED_POST_SELECTOR = '[data-urn^="urn:li:activity"], [data-urn^="urn:li:aggregate"]';

  var LABEL_SELECTORS = [
    '.update-components-header',
    '.feed-shared-actor__supplementary-actor-info',
    '.update-components-actor__supplementary-actor-info',
    '.feed-shared-actor__sub-description'
  ];

  var filteringEnabled = true;

  function getLabelText(postNode) {
    for (var i = 0; i < LABEL_SELECTORS.length; i++) {
      var el = postNode.querySelector(LABEL_SELECTORS[i]);
      if (el && el.textContent) {
        return el.textContent;
      }
    }
    return '';
  }

  function shouldFilterPost(postNode) {
    var labelText = getLabelText(postNode);
    return isFilterableLabel(labelText, SUGGESTION_PATTERNS);
  }

  function processPost(postNode) {
    if (!filteringEnabled) return;
    if (shouldFilterPost(postNode)) {
      postNode.remove();
    }
  }

  function scanExisting() {
    var posts = document.querySelectorAll(FEED_POST_SELECTOR);
    for (var i = 0; i < posts.length; i++) {
      processPost(posts[i]);
    }
  }

  function handleMutations(mutations) {
    if (!filteringEnabled) return;
    for (var m = 0; m < mutations.length; m++) {
      var addedNodes = mutations[m].addedNodes;
      for (var n = 0; n < addedNodes.length; n++) {
        var node = addedNodes[n];
        if (node.nodeType !== 1) continue;

        if (node.matches && node.matches(FEED_POST_SELECTOR)) {
          processPost(node);
        }

        if (node.querySelectorAll) {
          var nested = node.querySelectorAll(FEED_POST_SELECTOR);
          for (var i = 0; i < nested.length; i++) {
            processPost(nested[i]);
          }
        }
      }
    }
  }

  function init() {
    var receivedUpdate = false;

    // Registered before the get() below so a toggle that lands while the get()
    // is in flight is never clobbered by that get()'s now-stale result.
    chrome.storage.onChanged.addListener(function (changes, areaName) {
      if (areaName !== 'local' || !changes.filteringEnabled) return;
      receivedUpdate = true;
      filteringEnabled = changes.filteringEnabled.newValue;
    });

    chrome.storage.local.get({ filteringEnabled: true }, function (result) {
      if (!receivedUpdate) {
        filteringEnabled = result.filteringEnabled;
      }
      scanExisting();

      var observer = new MutationObserver(handleMutations);
      observer.observe(document.body, { childList: true, subtree: true });
    });
  }

  init();
})();
