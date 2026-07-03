function isFilterableLabel(labelText, patterns) {
  if (!labelText) return false;
  var lowerLabel = labelText.toLowerCase();
  for (var i = 0; i < patterns.length; i++) {
    if (lowerLabel.indexOf(patterns[i].toLowerCase()) !== -1) {
      return true;
    }
  }
  return false;
}

if (typeof module !== 'undefined') {
  module.exports = { isFilterableLabel: isFilterableLabel };
}
