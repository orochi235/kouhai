import { type ReactNode, useState } from 'react';
import { PaneStrip } from 'windease/react';
import 'windease/styles.css';
import './Panes.css';

/** Each pane's share of the width as last dragged, by pane id; per browser. */
const SHARES_KEY = 'dixeram.paneShares.v1';

export type Pane = {
  id: string;
  /** Its name, which the seams beside it are named after. */
  title: string;
  node: ReactNode;
  /** Share of the width before it is dragged; unset on the one pane that takes what the others leave. */
  share?: number;
  /** The least it shrinks to, in px. */
  min: number;
};

function readShares(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(SHARES_KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

function writeShares(shares: Record<string, number>) {
  try {
    localStorage.setItem(SHARES_KEY, JSON.stringify(shares));
  } catch {
    // Storage unavailable: widths last this visit.
  }
}

/** The page's columns side by side; dragging the seam between two trades width between them. */
export function Panes({ panes }: { panes: readonly Pane[] }) {
  const [shares, setShares] = useState(readShares);
  return (
    <PaneStrip
      axis="x"
      unit="share"
      className="panes"
      sizes={shares}
      onSizesChange={(next) => {
        setShares(next);
        writeShares(next);
      }}
      panes={panes.map(({ id, title, node, share, min }) => ({
        id,
        title,
        min,
        content: <div className="pane">{node}</div>,
        ...(share === undefined ? { fill: true } : { size: share }),
      }))}
    />
  );
}
