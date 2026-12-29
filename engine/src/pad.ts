const KEYS: Record<number, string> = { 0: ' ', 1: 'Backspace', 4: 'PageUp', 5: 'PageDown', 9: 'Escape', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };

export function pad(root: HTMLElement): void {
  const held = new Map<string, number>();
  let on = false;
  const send = (type: 'keydown' | 'keyup', key: string, repeat = false): void => {
    const at = document.activeElement;
    if (key === ' ' && type === 'keydown' && at instanceof HTMLElement && at.matches('button') && root.contains(at)) { at.click(); return }
    (at ?? document.body).dispatchEvent(new KeyboardEvent(type, { key, repeat, bubbles: true, cancelable: true }));
  };
  function read(ms: number): void {
    const pads = navigator.getGamepads().filter(p => p !== null);
    if (!pads.length) { on = false; return }
    requestAnimationFrame(read);
    const down = new Set<string>();
    for (const p of pads) {
      for (const [i, key] of Object.entries(KEYS)) if (p.buttons[Number(i)]?.pressed) down.add(key);
      const [x = 0, y = 0] = p.axes;
      if (Math.abs(x) > .55) down.add(x > 0 ? 'ArrowRight' : 'ArrowLeft');
      if (Math.abs(y) > .55) down.add(y > 0 ? 'ArrowDown' : 'ArrowUp');
    }
    for (const key of down) {
      const next = held.get(key);
      if (next === undefined) { held.set(key, ms + 420); send('keydown', key) } else if (ms > next && key.startsWith('Arrow')) { held.set(key, ms + 130); send('keydown', key, true) }
    }
    for (const key of held.keys()) if (!down.has(key)) { held.delete(key); send('keyup', key) }
  }
  addEventListener('gamepadconnected', () => { if (!on) { on = true; requestAnimationFrame(read) } });
}
