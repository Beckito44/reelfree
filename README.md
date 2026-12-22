# ReelFree

ReelFree opens Instagram, YouTube, Snapchat, X and Reddit inside one phone app, with Reels, Shorts, Spotlight, Explore and ads stripped out. Messages, profiles and search still work.

The point is to answer a message without falling into a feed. The idea comes from SocialLite, and this is my own version.

**Status:** works in Expo Go. It's a personal project and isn't on the App Store.

## How it works

Each platform's mobile website loads in a WebView. Before the page appears, the app injects a script that:

1. Hides the Reels tab, Shorts shelves, ad cards and similar parts with CSS.
2. Watches the address. Landing on a blocked page like `/reels/` sends you back.
3. Lets you watch one reel a friend sent, then stops you from swiping to the next.
4. Hides posts labeled "Sponsored" or "Suggested for you".

It also counts how long you spend in each app today. Settings and times stay on your phone.

## Run it

You need [Node.js](https://nodejs.org) and the Expo Go app on your phone.

```bash
npm install
npx expo start
```

Scan the QR code with your phone on the same Wi-Fi. If your network blocks that, use `npx expo start --tunnel`.

## Change what gets blocked

Every rule is a plain entry in [`src/platforms.ts`](src/platforms.ts), and each one can be switched off in Settings. These sites change often. When something slips through, find a stable selector in your browser's dev tools and add it to that rule.

| File | What it does |
| --- | --- |
| [`src/platforms.ts`](src/platforms.ts) | Each site's address and block rules |
| [`src/injected.ts`](src/injected.ts) | The script that runs inside each site |
| [`src/PlatformScreen.tsx`](src/PlatformScreen.tsx) | The WebView, time counter and "Blocked" message |
| [`src/AppPager.tsx`](src/AppPager.tsx) | Swiping between apps |
| [`src/storage.ts`](src/storage.ts) | Saves settings and time on the phone |

## Known limits

- No push notifications in Expo Go.
- Posting is limited to what each mobile website allows.
- Snapchat's site is built for computers, so it looks small.
- Instagram's terms don't allow modified clients, so there's a small chance an account gets flagged. Use it at your own risk.
- There are no automated tests yet, only type checking.

## Built with

React Native, Expo, TypeScript. Built with Claude Code.

Not affiliated with any of the platforms it opens.

## License

[MIT](LICENSE). The project started from the Expo starter template, so its notice is included.
