(function () {
  console.log('[LinkedIn Feed Filter] content script file loaded');

  // Legacy/alternate markup some accounts or A/B tests may still serve.
  var FEED_POST_SELECTOR = '[data-urn^="urn:li:activity"], [data-urn^="urn:li:aggregate"]';

  var LABEL_SELECTORS = [
    '.update-components-header',
    '.feed-shared-actor__supplementary-actor-info',
    '.update-components-actor__supplementary-actor-info',
    '.feed-shared-actor__sub-description'
  ];

  // Every feed post carries a visually-hidden "Feed post" <h2> for screen
  // readers, sitting at the top of the post card. This is a more stable
  // anchor than LinkedIn's per-build hashed CSS classes.
  function isPostHeading(el) {
    return el.tagName === 'H2' && el.textContent.trim() === 'Feed post';
  }

  function findPostContainers(root) {
    var containers = [];
    var headings = root.querySelectorAll('h2');
    for (var i = 0; i < headings.length; i++) {
      if (isPostHeading(headings[i]) && headings[i].parentElement) {
        containers.push(headings[i].parentElement);
      }
    }
    if (root.querySelectorAll) {
      var legacy = root.querySelectorAll(FEED_POST_SELECTOR);
      for (var j = 0; j < legacy.length; j++) {
        if (containers.indexOf(legacy[j]) === -1) {
          containers.push(legacy[j]);
        }
      }
    }
    return containers;
  }

  var filteringEnabled = true;

  function getLabelText(postNode) {
    for (var i = 0; i < LABEL_SELECTORS.length; i++) {
      var el = postNode.querySelector(LABEL_SELECTORS[i]);
      if (el && el.textContent) {
        return el.textContent;
      }
    }

    // LinkedIn separates a post's suggestion/promoted label from the rest of
    // the post with a presentational <hr>. The element right before it holds
    // the label text -- empty for an ordinary organic post.
    var divider = postNode.querySelector('hr');
    if (divider && divider.previousElementSibling) {
      return divider.previousElementSibling.textContent || '';
    }

    return '';
  }

  function shouldFilterPost(postNode) {
    var labelText = getLabelText(postNode);
    return isFilterableLabel(labelText, SUGGESTION_PATTERNS);
  }

  var HIDDEN_MARKER = 'data-linkedin-declutter-hidden';

  // LinkedIn's feed is a virtualized list (each item carries role="listitem");
  // the list re-syncs its DOM to its own model on every re-render, so a
  // removed node it still expects to exist gets silently re-inserted. Hiding
  // via CSS instead of removing avoids fighting that reconciliation, and
  // hiding at the listitem level (rather than a nested wrapper) collapses the
  // whole slot instead of leaving an empty shell.
  function closestListItem(el) {
    var node = el;
    while (node && node !== document.body) {
      if (node.getAttribute && node.getAttribute('role') === 'listitem') {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  function processPost(postNode) {
    if (!filteringEnabled) return;
    var target = closestListItem(postNode) || postNode;
    if (target.hasAttribute(HIDDEN_MARKER)) return;
    if (shouldFilterPost(postNode)) {
      target.style.setProperty('display', 'none', 'important');
      target.setAttribute(HIDDEN_MARKER, 'true');
    }
  }

  function scanExisting() {
    var posts = findPostContainers(document);
    var filteredCount = 0;
    for (var i = 0; i < posts.length; i++) {
      try {
        var before = filteringEnabled;
        var target = closestListItem(posts[i]) || posts[i];
        var alreadyHidden = target.hasAttribute(HIDDEN_MARKER);
        processPost(posts[i]);
        if (!alreadyHidden && target.hasAttribute(HIDDEN_MARKER)) filteredCount++;
      } catch (err) {
        console.error('[LinkedIn Feed Filter] error processing post', i, err);
      }
    }
    console.log(
      '[LinkedIn Feed Filter] initial scan complete: filteringEnabled=' +
        filteringEnabled + ', posts found=' + posts.length +
        ', newly filtered=' + filteredCount
    );
  }

  var mutationCallCount = 0;
  var mutationAddedNodeTotal = 0;
  var mutationHeadingMatches = 0;

  function handleMutations(mutations) {
    mutationCallCount++;
    if (!filteringEnabled) return;
    try {
      for (var m = 0; m < mutations.length; m++) {
        var addedNodes = mutations[m].addedNodes;
        mutationAddedNodeTotal += addedNodes.length;
        for (var n = 0; n < addedNodes.length; n++) {
          var node = addedNodes[n];
          if (node.nodeType !== 1) continue;

          if (isPostHeading(node) && node.parentElement) {
            mutationHeadingMatches++;
            processPost(node.parentElement);
          }
          if (node.matches && node.matches(FEED_POST_SELECTOR)) {
            processPost(node);
          }

          if (node.querySelectorAll) {
            var nested = findPostContainers(node);
            if (nested.length) mutationHeadingMatches += nested.length;
            for (var i = 0; i < nested.length; i++) {
              processPost(nested[i]);
            }
          }
        }
      }
    } catch (err) {
      console.error('[LinkedIn Feed Filter] handleMutations threw', err);
    }
    if (mutationCallCount % 10 === 0 || mutationHeadingMatches > 0) {
      console.log(
        '[LinkedIn Feed Filter] mutation batches=' + mutationCallCount +
          ', added nodes seen=' + mutationAddedNodeTotal +
          ', post headings matched=' + mutationHeadingMatches
      );
    }
  }

  function init() {
    console.log('[LinkedIn Feed Filter] init() starting');
    var receivedUpdate = false;

    // Registered before the get() below so a toggle that lands while the get()
    // is in flight is never clobbered by that get()'s now-stale result.
    chrome.storage.onChanged.addListener(function (changes, areaName) {
      if (areaName !== 'local' || !changes.filteringEnabled) return;
      receivedUpdate = true;
      filteringEnabled = changes.filteringEnabled.newValue;
    });

    chrome.storage.local.get({ filteringEnabled: true }, function (result) {
      console.log('[LinkedIn Feed Filter] storage.local.get callback fired, result=', result, 'lastError=', chrome.runtime.lastError);
      if (!receivedUpdate) {
        filteringEnabled = result.filteringEnabled;
      }
      scanExisting();

      var observer = new MutationObserver(handleMutations);
      observer.observe(document.body, { childList: true, subtree: true });
      console.log('[LinkedIn Feed Filter] MutationObserver attached');
    });
  }

  try {
    init();
  } catch (err) {
    console.error('[LinkedIn Feed Filter] init() threw synchronously', err);
  }
})();
