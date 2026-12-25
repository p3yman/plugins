// Real app icons for the home screens of an icon mock. They belong to their makers, so they are never part of
// this plugin: they come from Apple's public App Store lookup and stay in a cache on this computer.
import { cpSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { home, makeDir, writeJson } from './store.mjs';

const both = { 'com.spotify.client': 'Spotify', 'net.whatsapp.WhatsApp': 'WhatsApp', 'com.burbn.instagram': 'Instagram', 'com.google.ios.youtube': 'YouTube', 'com.google.Gmail': 'Gmail', 'com.google.Maps': 'Google Maps', 'com.google.chrome.ios': 'Chrome', 'com.google.photos': 'Google Photos', 'com.google.Translate': 'Translate', 'com.zhiliaoapp.musically': 'TikTok', 'com.netflix.Netflix': 'Netflix', 'ph.telegra.Telegraph': 'Telegram', 'com.tinyspeck.chatlyio': 'Slack', 'com.duolingo.DuolingoMobile': 'Duolingo', 'com.ubercab.UberClient': 'Uber', 'com.airbnb.app': 'Airbnb', 'com.atebits.Tweetie2': 'X', 'com.hammerandchisel.discord': 'Discord', pinterest: 'Pinterest', 'com.toyopagroup.picaboo': 'Snapchat', 'com.reddit.Reddit': 'Reddit', 'com.linkedin.LinkedIn': 'LinkedIn', 'com.amazon.Amazon': 'Amazon', 'com.openai.chat': 'ChatGPT', 'com.anthropic.claude': 'Claude', 'notion.id': 'Notion', 'com.strava.stravaride': 'Strava', 'com.shazam.Shazam': 'Shazam', 'com.getdropbox.Dropbox': 'Dropbox', 'com.facebook.Facebook': 'Facebook', 'com.booking.BookingApp': 'Booking', 'com.revolut.revolut': 'Revolut' };
const iphone = { 'com.apple.mobilephone': 'Phone', 'com.apple.mobilesafari': 'Safari', 'com.apple.MobileSMS': 'Messages', 'com.apple.Music': 'Music', 'com.apple.mobilecal': 'Calendar', 'com.apple.weather': 'Weather', 'com.apple.Maps': 'Maps', 'com.apple.mobilenotes': 'Notes', 'com.apple.reminders': 'Reminders', 'com.apple.podcasts': 'Podcasts', 'com.apple.mobilemail': 'Mail', 'com.apple.DocumentsApp': 'Files', 'com.apple.facetime': 'FaceTime', 'com.apple.camera': 'Camera', 'com.apple.mobileslideshow': 'Photos', 'com.apple.Health': 'Health', 'com.apple.Home': 'Home', 'com.apple.shortcuts': 'Shortcuts', 'com.apple.iBooks': 'Books', 'com.apple.calculator': 'Calculator' };
const android = { 'com.google.calendar': 'Calendar', 'com.google.Drive': 'Drive', 'com.google.GoogleMobile': 'Google', 'com.google.Docs': 'Docs', 'com.google.ios.youtubemusic': 'YT Music', 'com.google.Keep': 'Keep' };
const docked = { iphone: ['com.apple.mobilephone', 'com.apple.mobilesafari', 'com.apple.MobileSMS', 'com.apple.Music'], android: ['com.google.Gmail', 'com.google.chrome.ios', 'net.whatsapp.WhatsApp', 'com.google.photos'] };
const from = (apps, on) => Object.entries(apps).map(([id, name]) => ({ id, name, on }));
const apps = [...from(both, ['iphone', 'android']), ...from(iphone, ['iphone']), ...from(android, ['android'])];

/** Puts the icons and their list in `into`. Returns how many are missing, e.g. without a connection. */
export async function homeApps(into) {
  const cache = join(home, '.apps');
  const cached = ({ id }) => join(cache, `${id}.jpg`);
  makeDir(cache);
  makeDir(into);
  const old = apps.filter((app) => !existsSync(cached(app)) || Date.now() - statSync(cached(app)).mtimeMs > 60 * 86400e3);
  if (old.length) {
    try {
      const get = (url) => fetch(url, { signal: AbortSignal.timeout(15_000) }).then((response) => (response.ok ? response : Promise.reject(new Error(`HTTP ${response.status}`))));
      const { results } = await get(`https://itunes.apple.com/lookup?country=us&bundleId=${old.map((app) => app.id).join(',')}`).then((response) => response.json());
      await Promise.allSettled(results.map(async ({ bundleId, artworkUrl512 }) => {
        const app = old.find(({ id }) => id.toLowerCase() === bundleId.toLowerCase());
        if (app) writeFileSync(cached(app), Buffer.from(await (await get(artworkUrl512.replace('512x512bb', '192x192bb'))).arrayBuffer()));
      }));
    } catch {}
  }
  const have = apps.filter((app) => existsSync(cached(app)));
  for (const app of have) cpSync(cached(app), join(into, `${app.id}.jpg`));
  writeJson(join(into, 'apps.json'), { apps: have, docked });
  return apps.length - have.length;
}
