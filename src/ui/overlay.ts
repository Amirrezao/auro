import { markLoaded } from '../core/events';

/* ---------- overlays ---------- */
/** One native <dialog> for the menu, search, bag drawer and modal windows: the browser traps focus, closes it on Escape,
    makes the page behind it inert and keeps it above everything else. */
export const ov = document.getElementById('ov') as HTMLDialogElement,
  overlayPanel = document.getElementById('ovp')!;
export type OverlayKind = 'menu' | 'search' | 'drawer' | 'modal';
export let ovKind: OverlayKind | null = null,
  ovBack: HTMLElement | null = null;
/** Buttons that carry command="show-modal" open the dialog by themselves in browsers that know it; the others use a click handler. */
export const INVOKERS = 'commandForElement' in HTMLButtonElement.prototype;

/** Puts the content in place without opening the dialog. */
export function fillOv(kind: OverlayKind, html: string, label: string, from?: HTMLElement | null) {
  if (!ovKind) ovBack = from ?? (document.activeElement as HTMLElement | null);
  ovKind = kind;
  ov.className = 'ov ' + kind;
  ov.setAttribute('aria-label', label);
  overlayPanel.innerHTML =
    `<button class="ov-x" command="close" commandfor="ov" data-act="close" aria-label="Close">×</button>` +
    html;
  markLoaded(overlayPanel);
  document.getElementById('burger')!.setAttribute('aria-expanded', String(kind === 'menu'));
}
function focusIn() {
  const f = overlayPanel.querySelector<HTMLElement>('[autofocus]');
  (f || overlayPanel).focus();
}
export function openOv(kind: OverlayKind, html: string, label: string) {
  fillOv(kind, html, label);
  if (!ov.open) ov.showModal();
  focusIn();
}
function reset() {
  document.getElementById('burger')!.setAttribute('aria-expanded', 'false');
  ovKind = null;
  overlayPanel.innerHTML = '';
}
export function closeOv(silent?: boolean) {
  if (!ovKind) return;
  reset();
  if (ov.open) ov.close();
  if (!silent && ovBack && ovBack.isConnected) ovBack.focus();
}
/* a close the browser made itself (Escape) */
ov.addEventListener('close', () => {
  if (!ovKind) return;
  reset();
  if (ovBack && ovBack.isConnected) ovBack.focus();
});
/* a press on the dim area around the panel */
ov.addEventListener('click', e => {
  if (e.target === ov) closeOv();
});
/** Low-power device: few cores or little memory (deviceMemory is Chromium-only). */
export const LOWP =
  (navigator.hardwareConcurrency || 8) <= 4 ||
  ((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8) <= 4;
