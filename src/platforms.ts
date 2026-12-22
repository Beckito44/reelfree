// Each platform is the site's mobile web version, loaded in a WebView.
// "Rules" are the things we strip out. Each rule can:
//   css          - hide elements with CSS
//   blockedPaths - regexes for URL paths that get bounced back
//   redirects    - regexes that send you somewhere else ($1 = first capture group)
//   hideByText   - hide a container when one of its spans says an exact word (ads)
//   singleVideo  - regex for a single video page. You can open one (say, from a DM),
//                  but going from one video straight to another gets bounced.
//
// Sites change their HTML all the time. If something stops getting blocked,
// open the site in a desktop browser, inspect the element, and update the selector here.

import type { IconName } from './ui';

export type HideByText = { selector: string; texts: string[] };

export type Rule = {
  id: string;
  label: string;
  hint?: string; // smaller second line under the label
  defaultOn: boolean;
  css?: string;
  blockedPaths?: string[];
  redirects?: { from: string; to: string }[];
  hideByText?: HideByText[];
  singleVideo?: string;
};

export type Platform = {
  id: string;
  name: string;
  color: string;
  icon: IconName;
  url: string;
  home: string; // path to fall back to when a blocked page is the first page loaded
  userAgent: string;
  note?: string;
  rules: Rule[];
};

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const MAC_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

export const PLATFORMS: Platform[] = [
  {
    id: 'instagram',
    name: 'Instagram',
    color: '#E1306C',
    icon: 'logo-instagram',
    url: 'https://www.instagram.com/',
    home: '/',
    userAgent: IPHONE_SAFARI,
    rules: [
      {
        id: 'reels',
        label: 'Block Reels tab',
        hint: 'A reel sent to you still plays, one at a time.',
        defaultOn: true,
        css: 'a[href="/reels/"] { display: none !important; }',
        blockedPaths: ['^/reels/?$'],
        singleVideo: '^/reels?/[^/]+',
      },
      {
        id: 'explore',
        label: 'Block Explore grid',
        hint: 'Search still works.',
        defaultOn: true,
        redirects: [{ from: '^/explore/?$', to: '/explore/search/' }],
      },
      {
        id: 'ads',
        label: 'Hide sponsored posts',
        defaultOn: true,
        hideByText: [{ selector: 'article', texts: ['Sponsored', 'Ad'] }],
      },
      {
        id: 'suggested',
        label: 'Hide suggested posts',
        defaultOn: true,
        hideByText: [{ selector: 'article', texts: ['Suggested for you', 'Suggested posts'] }],
      },
      {
        id: 'feed',
        label: 'Hide home feed entirely',
        hint: 'DMs and stories only.',
        defaultOn: false,
        css: 'html[data-rf-path="/"] main article { display: none !important; }',
      },
    ],
  },
  {
    id: 'youtube',
    name: 'YouTube',
    color: '#FF0000',
    icon: 'logo-youtube',
    url: 'https://m.youtube.com/',
    home: '/',
    userAgent: IPHONE_SAFARI,
    rules: [
      {
        id: 'shorts',
        label: 'Remove Shorts',
        hint: 'A Short link opens as a normal video.',
        defaultOn: true,
        redirects: [{ from: '^/shorts/([^/?]+)', to: '/watch?v=$1' }],
        css: `
          ytm-reel-shelf-renderer,
          ytm-shorts-lockup-view-model,
          ytm-shorts-lockup-view-model-v2,
          ytm-rich-section-renderer:has(ytm-reel-shelf-renderer),
          ytm-rich-section-renderer:has(ytm-shorts-lockup-view-model),
          ytm-rich-section-renderer:has(ytm-shorts-lockup-view-model-v2),
          grid-shelf-view-model:has(ytm-shorts-lockup-view-model),
          ytm-pivot-bar-item-renderer:has(.pivot-shorts),
          ytm-pivot-bar-item-renderer:has(a[href^="/shorts"]),
          a[href^="/shorts"] { display: none !important; }`,
        blockedPaths: ['^/shorts/?$'],
      },
      {
        id: 'ads',
        label: 'Hide promoted videos and ad cards',
        defaultOn: true,
        css: `
          ytm-promoted-sparkles-web-renderer,
          ytm-promoted-video-renderer,
          ytm-companion-ad-renderer,
          ytm-ad-slot-renderer,
          ad-slot-renderer { display: none !important; }`,
      },
      {
        id: 'explore',
        label: 'Block Trending / Explore pages',
        defaultOn: true,
        blockedPaths: ['^/feed/(trending|explore)'],
      },
      {
        id: 'homefeed',
        label: 'Hide home recommendations',
        hint: 'Use search and subscriptions.',
        defaultOn: false,
        css: 'html[data-rf-path="/"] ytm-rich-grid-renderer, html[data-rf-path="/"] ytm-section-list-renderer { display: none !important; }',
      },
      {
        id: 'related',
        label: 'Hide related videos under a video',
        defaultOn: false,
        css: 'ytm-item-section-renderer[section-identifier="related-items"], ytm-watch-next-secondary-results-renderer { display: none !important; }',
      },
    ],
  },
  {
    id: 'snapchat',
    name: 'Snapchat',
    color: '#FFFC00',
    icon: 'logo-snapchat',
    url: 'https://www.snapchat.com/web',
    home: '/web',
    // Snapchat's web chat only works on desktop browsers, so we pretend to be one.
    userAgent: MAC_SAFARI,
    note: 'Snapchat web is built for desktop, so it may look small. Chat works best.',
    rules: [
      {
        id: 'spotlight',
        label: 'Block Spotlight',
        defaultOn: true,
        css: 'a[href*="/spotlight"] { display: none !important; }',
        blockedPaths: ['^/spotlight'],
      },
      {
        id: 'discover',
        label: 'Block Discover / Stories feed',
        defaultOn: true,
        css: 'a[href*="/discover"] { display: none !important; }',
        blockedPaths: ['^/discover'],
      },
    ],
  },
  {
    id: 'x',
    name: 'X',
    color: '#1D9BF0',
    icon: 'logo-x',
    url: 'https://x.com/home',
    home: '/home',
    userAgent: IPHONE_SAFARI,
    rules: [
      {
        id: 'ads',
        label: 'Hide promoted posts',
        defaultOn: true,
        hideByText: [{ selector: 'article', texts: ['Ad', 'Promoted'] }],
      },
      {
        id: 'video',
        label: 'Block the swipe-up video feed',
        defaultOn: true,
        blockedPaths: ['^/i/(videos|immersive)'],
      },
      {
        id: 'extras',
        label: 'Hide Grok and Premium links',
        defaultOn: true,
        css: 'a[href="/i/grok"], a[href^="/i/premium"], a[href="/i/verified-choose"] { display: none !important; }',
      },
      {
        id: 'explore',
        label: 'Block Explore / Trending',
        hint: 'This also removes search.',
        defaultOn: false,
        css: 'a[href="/explore"] { display: none !important; }',
        blockedPaths: ['^/explore', '^/i/trends'],
      },
    ],
  },
  {
    id: 'reddit',
    name: 'Reddit',
    color: '#FF4500',
    icon: 'logo-reddit',
    url: 'https://www.reddit.com/',
    home: '/',
    userAgent: IPHONE_SAFARI,
    rules: [
      {
        id: 'popular',
        label: 'Block r/popular and r/all',
        defaultOn: true,
        css: 'a[href^="/r/popular"], a[href^="/r/all"] { display: none !important; }',
        blockedPaths: ['^/r/(popular|all)/?'],
      },
      {
        id: 'ads',
        label: 'Hide promoted posts',
        defaultOn: true,
        css: 'shreddit-ad-post, shreddit-comments-page-ad, shreddit-dynamic-ad-link, [data-testid="ad"] { display: none !important; }',
      },
      {
        id: 'feed',
        label: 'Hide home feed',
        hint: 'Open subreddits on purpose.',
        defaultOn: false,
        css: 'html[data-rf-path="/"] shreddit-feed { display: none !important; }',
      },
    ],
  },
];

export const findPlatform = (id: string) => PLATFORMS.find((p) => p.id === id);
