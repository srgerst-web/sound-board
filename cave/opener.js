export function makeOpener(door, { haste = 1 } = {}) {
  const roll = (a, b) => a + (b - a) * Math.random(), shape = door.querySelector('#shape'), words = door.querySelector('#chin'), box = door.querySelector('#box'); let t = 0, dip = 6, down = -1, word = 9, noise = 5, on = true; const seen = { dips: 0, words: 0 };
  function surface() {
    const b = box.getBoundingClientRect(), W = innerWidth, H = innerHeight, spots = [], wide = 170, high = 40; if (b.top > high + 16) spots.push([roll(12, W - wide), roll(8, b.top - high)]); if (H - b.bottom > high + 16) spots.push([roll(12, W - wide), roll(b.bottom + 4, H - high)]); if (b.left > wide + 20) spots.push([roll(8, b.left - wide), roll(H * 0.15, H * 0.8)]); if (W - b.right > wide + 20) spots.push([roll(b.right + 8, W - wide), roll(H * 0.15, H * 0.8)]);
    const s = spots[Math.floor(Math.random() * spots.length)] ?? [roll(12, W - wide), 6]; words.style.left = s[0] + 'px'; words.style.top = s[1] + 'px'; words.classList.remove('up'); void words.offsetWidth; words.classList.add('up'); seen.words++;
  }
  function tick(dt, sound) {
    if (!on) return 1; t += dt * haste; let light = 1;
    {
      if (down < 0 && t > dip) { down = t; seen.dips++; const left = Math.random() < 0.5; shape.style.left = left ? '-6vw' : ''; shape.style.right = left ? '' : '-6vw'; shape.style.setProperty('--go', left ? '-1' : '1'); shape.classList.remove('there'); void shape.offsetWidth; shape.classList.add('there'); }
      if (down >= 0) { const s = t - down, ease = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }; light = 1 - 0.86 * ease(s / 1.1) * (1 - ease((s - 2.4) / 2.2)); if (s > 4.8) { down = -1; dip = t + roll(8, 16); } }
    }
    if (t > word) { surface(); word = t + roll(15, 28); } if (sound && t > noise) { Math.random() < 0.5 ? sound.chain() : sound.breath(); noise = t + roll(9, 18); } return light;
  }
  return { tick, stop() { on = false; words.classList.remove('up'); }, seen };
}
