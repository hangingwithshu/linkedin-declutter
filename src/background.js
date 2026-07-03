function updateBadge(filteringEnabled) {
  if (filteringEnabled) {
    chrome.action.setBadgeText({ text: '' });
  } else {
    chrome.action.setBadgeText({ text: 'OFF' });
    chrome.action.setBadgeBackgroundColor({ color: '#888888' });
  }
}

var toggleInFlight = false;

chrome.action.onClicked.addListener(function () {
  // Guards against a fast double-click reading the pre-write value from the
  // first click's still-in-flight get(), which would net out to one flip
  // instead of two.
  if (toggleInFlight) return;
  toggleInFlight = true;

  chrome.storage.local.get({ filteringEnabled: true }, function (result) {
    var next = !result.filteringEnabled;
    chrome.storage.local.set({ filteringEnabled: next }, function () {
      updateBadge(next);
      toggleInFlight = false;
    });
  });
});

chrome.storage.local.get({ filteringEnabled: true }, function (result) {
  updateBadge(result.filteringEnabled);
});
