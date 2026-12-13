import { chromium, devices, type Browser, type BrowserContextOptions } from 'playwright-core';
import type { DeviceSpec } from './pages.ts';

/** Chrome from the machine; set CHROME_PATH to use another build. */
export const CHROME = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';

export function launch(): Promise<Browser> {
  return chromium.launch({
    executablePath: CHROME,
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
  });
}

/** Context options for one entry of the device matrix. */
export function contextFor(spec: DeviceSpec): BrowserContextOptions {
  if (spec.profile) {
    const { defaultBrowserType: _ignored, ...profile } = devices[spec.profile];
    return profile;
  }
  return { viewport: { width: spec.width ?? 1280, height: spec.height ?? 800 }, deviceScaleFactor: 1 };
}

/** Same random numbers on every run, so pages that shuffle things stay comparable. */
export const SEEDED_RANDOM = `Math.random=(()=>{let s=1;return()=>{s=(s*16807)%2147483647;return (s-1)/2147483646}})();`;

/** Web fonts are blocked so every run falls back to the same local fonts. */
export const BLOCKED_HOSTS = /^https:\/\/(fonts\.(googleapis|gstatic)\.com|accounts\.)/;
