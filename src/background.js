function updateBadge(filteringEnabled) {
  if (filteringEnabled) {
    chrome.action.setBadgeText({ text: '' });
  } else {
    chrome.action.setBadgeText({ text: 'OFF' });
    chrome.action.setBadgeBackgroundColor({ color: '#888888' });
  }
}

chrome.action.onClicked.addListener(function () {
  chrome.storage.local.get({ filteringEnabled: true }, function (result) {
    var next = !result.filteringEnabled;
    chrome.storage.local.set({ filteringEnabled: next }, function () {
      updateBadge(next);
    });
  });
});

chrome.storage.local.get({ filteringEnabled: true }, function (result) {
  updateBadge(result.filteringEnabled);
});
