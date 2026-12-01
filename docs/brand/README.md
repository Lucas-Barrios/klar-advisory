# Klar logo

"Klar" set in Big Shoulders Display 800 (SIL Open Font License), outlined, plus a yellow stop: *alles klar.*

## Files

| File | Use |
|---|---|
| `frontend/public/brand/klar-wordmark.svg` | Primary, ink `#0D2440` on light ground, with flap seam |
| `frontend/public/brand/klar-wordmark-reversed.svg` | Flap-ink `#F4F6F8` on the board `#1B2229` |
| `frontend/public/brand/klar-wordmark-small.svg` | Under 40px tall: no seam |
| `frontend/public/brand/klar-icon.svg` | App icon: split K and stop on the board tile |
| `frontend/app/icon.svg`, `favicon.ico`, `apple-icon.png` | Browser and home-screen icons |
| `frontend/components/KlarLogo.tsx` | React wordmark; letters use `currentColor`, seam on at 40px and up |

## Rules

- **The seam is a horizontal cut at half the x-height.** The lower half drops 1.8% of the em. Draw it only when the logo is 40px tall or more; below that, use the small version.
- **The stop is always signal yellow `#FFC20E`.** It is a square with 10% corner radius, sitting on the baseline of the lower half. Never recolour it, and never put it on yellow.
- **Letters are ink on light grounds and flap-ink on the board.** No gradients, outlines or shadows.
- **Clear space is the stop's width on every side.**
- **Motion (web hero only):** letters cycle through Cyrillic, Greek and accented Latin lookalikes, then settle left to right with the stop landing last. It plays once, has a replay control, and is off under `prefers-reduced-motion`. The reference is the Wordmark artboard on the Claude design canvas.

## Rebuilding

`build_logo.py` makes the SVGs from the font outlines. It reads `glyphs.json`, which holds the K, l, a, r outlines exported with fontTools from `BigShouldersDisplay[wght].ttf` at `wght=800`.

```
python3 build_logo.py 36 340   # seam drop, stop size (font units, 2000 UPM)
```
