# LinkedIn Feed Filter

A Manifest V3 Chrome extension that hides algorithmic-suggestion and
Promoted/Sponsored posts from the LinkedIn feed, leaving organic posts from
your actual connections untouched.

## What it hides

Any feed post whose label matches:

- "Recommended for you"
- "Suggested for you"
- "Because you follow ..."
- "Promoted"
- "Sponsored"

Posts from connections, including reshares and "X likes this" / "X follows
this Page" social-proof posts, are left alone. "People you may know" and
"Add to your feed" widgets are out of scope since they're not posts.

## Installing

1. Clone this repo.
2. Go to `chrome://extensions`.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the repo folder.
5. Open or refresh `linkedin.com` and scroll the feed.

## Usage

Click the toolbar icon to toggle filtering on/off. A muted **OFF** badge
shows when filtering is disabled. Turning filtering off stops filtering new
content going forward; posts already hidden stay hidden until you refresh
the page. The toggle state is shared across all open LinkedIn tabs.

## How it works

- **Post detection**: every feed post carries a visually-hidden `<h2>Feed
  post</h2>` accessibility heading, which is a more stable anchor than
  LinkedIn's per-build hashed CSS classes.
- **Label matching**: the suggestion/promoted label sits in the element
  right before the `<hr>` divider inside each post card. That text is
  matched case-insensitively against the pattern list in `src/patterns.js`.
- **Hiding**: matched posts are hidden via `display:none` on their
  `role="listitem"` ancestor, not removed from the DOM. LinkedIn's feed is a
  virtualized list that re-syncs the DOM to its own model, so removing a
  node it still expects to exist gets it silently re-inserted.

## Files

| File | Purpose |
| --- | --- |
| `manifest.json` | MV3 manifest wiring up the content script and service worker |
| `src/patterns.js` | Editable list of suggestion/promoted label patterns |
| `src/matcher.js` | Pure `isFilterableLabel()` matching function |
| `src/content.js` | Feed scanning, mutation observing, and post hiding |
| `src/background.js` | Toolbar toggle and badge, shared via `chrome.storage.local` |
| `test/matcher.test.js` | `node --test` coverage for the matcher |

## Testing

```
node --test test/matcher.test.js
```

## Scope

This is a personal-use tool, not published to the Chrome Web Store. LinkedIn's
DOM structure and CSS classes change over time and across A/B tests; if
filtering stops working, the selectors in `src/content.js` are the first
place to check.

## Disclaimer

This is an independent personal project, not affiliated with, endorsed by,
or supported by LinkedIn Corporation. It works by reading and hiding elements
in the page you already loaded in your own browser; it doesn't collect,
transmit, or store any of your data. Because it depends on LinkedIn's
unofficial DOM structure, it can silently stop working after a LinkedIn
redesign, use at your own risk.

## License

[MIT](LICENSE)
