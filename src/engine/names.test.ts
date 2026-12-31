import { describe, expect, it } from 'vitest';
import { FILED, isFiled, ownTool, turnIn, turnLabel } from './names.ts';

describe('names', () => {
  it('reads back what kouhai writes, under either name', () => {
    expect(isFiled(`${FILED}\nq-1: why?`)).toBe(true);
    expect(isFiled('Filed in the dixeram ledger:\nq-1: why?')).toBe(true);
    expect(isFiled(`I ${FILED}`)).toBe(false);
    expect(turnIn(turnLabel('turn-0a1b2c3d'))).toBe('turn-0a1b2c3d');
  });

  it("names kouhai's tools without their prefix, and no other tool", () => {
    expect(ownTool('mcp__plugin_kouhai_kouhai__take')).toBe('take');
    expect(ownTool('mcp__dixeram__settle')).toBe('settle');
    expect(ownTool('mcp__other__take')).toBeNull();
    expect(ownTool('Bash')).toBeNull();
  });
});
