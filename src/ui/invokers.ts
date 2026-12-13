import { ov, fillOv, INVOKERS } from './overlay';
import { drawerHTML, menuHTML, searchHTML } from './overlay-views';

/* The menu, search and bag buttons are invokers (command="show-modal" commandfor="ov"). The browser opens the dialog;
   this fills it first, according to which button was pressed. */
type CommandEvent = Event & { command: string; source: HTMLElement | null };

export function setup() {
  if (!INVOKERS) return;
  ov.addEventListener('command', e => {
    const { command, source } = e as CommandEvent;
    if (command !== 'show-modal' || !source) return;
    const act = source.dataset.act;
    if (act === 'menu') fillOv('menu', menuHTML(), 'Menu', source);
    else if (act === 'search') fillOv('search', searchHTML(), 'Search', source);
    else if (act === 'bagopen') fillOv('drawer', drawerHTML(), 'Your bag', source);
    else return;
    /* the dialog is shown after this event; the field to type in gets the focus once it is */
    queueMicrotask(() => ov.querySelector<HTMLElement>('[autofocus]')?.focus());
  });
}
