import { ORDERS, type Order, SETTINGS, type Settings } from '@core/types.ts';
import { openPrefsSync, type PrefGroup } from '@weasel-js/prefs';
import { localStorageAdapter } from '@weasel-js/storage';
import { api } from './api.ts';
import { HAI, KOU, PRESETS } from './seals.ts';

const DEFAULT_SEAL = PRESETS[0] ?? { kou: '控', hai: '配' };

/** The page's preferences, kept per browser; Mod+, edits them. */
export const PREFS = {
  name: 'Preferences',
  children: {
    inbox: {
      name: 'Inbox',
      children: {
        openOn: {
          kind: 'enum',
          name: 'Open on',
          description:
            'The inbox the page shows when it opens; a link to one item opens that item’s inbox',
          default: 'question',
          options: [
            { value: 'question', label: 'Questions' },
            { value: 'task', label: 'Tasks' },
          ],
        },
        order: {
          kind: 'enum',
          name: 'Order by',
          description:
            'Newest first, by when each item was asked or by when it settled. The ledger keeps this one, so kouhai ls and the menu bar follow it too',
          default: SETTINGS.order,
          options: [
            { value: 'asked', label: 'When asked' },
            { value: 'settled', label: 'When settled' },
          ],
        },
        archiveDone: {
          kind: 'boolean',
          name: 'Archive done tasks',
          description:
            'A task settled as done goes straight to Archived, unless it is pinned. The ledger keeps this one, so it holds in every browser',
          default: SETTINGS.archiveDone,
        },
        readOnOpen: {
          kind: 'boolean',
          name: 'Mark read on open',
          description: 'Opening a settled item marks it read',
          default: true,
        },
      },
    },
    appearance: {
      name: 'Appearance',
      children: {
        sealPreset: {
          kind: 'enum',
          name: 'Seal',
          description:
            'The two kanji stamped behind the sidebar’s title, spelling kōhai in ateji: a real word read kōhai, or a pun',
          default: `${DEFAULT_SEAL.kou}${DEFAULT_SEAL.hai}`,
          options: [
            ...PRESETS.map((p) => ({
              value: `${p.kou}${p.hai}`,
              label: `${p.kou}${p.hai} · ${p.meaning}`,
            })),
            { value: 'custom', label: 'Your own pairing' },
          ],
        },
        sealKou: {
          kind: 'enum',
          name: 'Seal, top kanji (kō)',
          description: 'Any kanji read kō',
          default: DEFAULT_SEAL.kou,
          options: KOU.map((k) => ({ value: k.char, label: `${k.char} · ${k.gloss}` })),
        },
        sealHai: {
          kind: 'enum',
          name: 'Seal, bottom kanji (hai)',
          description: 'Any kanji read hai',
          default: DEFAULT_SEAL.hai,
          options: HAI.map((h) => ({ value: h.char, label: `${h.char} · ${h.gloss}` })),
        },
      },
    },
  },
} as const satisfies PrefGroup;

export const prefs = openPrefsSync(PREFS, {
  storage: localStorageAdapter,
  prefix: 'dixeram.prefs.',
});

/**
 * Mirrors the prefs the ledger keeps: takes the ledger's values on load, and sends each local change
 * back. The ledger's value is the one capture reads, so it wins.
 */
export function syncLedgerPrefs(s: Settings | null) {
  if (s && prefs.get('inbox.archiveDone') !== s.archiveDone)
    prefs.set('inbox.archiveDone', s.archiveDone);
  if (s && prefs.get('inbox.order') !== s.order) prefs.set('inbox.order', s.order);
  return prefs.subscribe((changes) => {
    for (const c of changes) {
      if (c.path === 'inbox.archiveDone' && typeof c.value === 'boolean')
        void api.saveSettings({ archiveDone: c.value }).catch(() => {});
      if (c.path === 'inbox.order' && ORDERS.includes(c.value as Order))
        void api.saveSettings({ order: c.value as Order }).catch(() => {});
    }
  });
}

/**
 * Keeps the seal's three dropdowns in step: a preset sets both kanji, and picking a kanji shows the
 * preset that pairing makes, or "Your own pairing".
 */
export function syncSealPrefs() {
  return prefs.subscribe((changes) => {
    for (const c of changes) {
      if (c.path === 'appearance.sealPreset') {
        const p = PRESETS.find((x) => `${x.kou}${x.hai}` === c.value);
        if (!p) continue;
        if (prefs.get('appearance.sealKou') !== p.kou) prefs.set('appearance.sealKou', p.kou);
        if (prefs.get('appearance.sealHai') !== p.hai) prefs.set('appearance.sealHai', p.hai);
      } else if (c.path === 'appearance.sealKou' || c.path === 'appearance.sealHai') {
        const pair = `${prefs.get('appearance.sealKou')}${prefs.get('appearance.sealHai')}`;
        const named = PRESETS.some((x) => `${x.kou}${x.hai}` === pair) ? pair : 'custom';
        if (prefs.get('appearance.sealPreset') !== named) prefs.set('appearance.sealPreset', named);
      }
    }
  });
}
