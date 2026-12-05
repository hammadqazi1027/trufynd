# Saved theme — “Olive v2”

This folder is a snapshot of the second theme: olive / oat / clay with Fraunces + Manrope.
The complete application at that point is preserved on:

```bash
git fetch origin
git checkout theme/olive-v2
```

To restore the theme on top of newer code:

```bash
cp docs/themes/olive-v2/tailwind.config.v2.js web/tailwind.config.js
cp docs/themes/olive-v2/index.v2.css web/src/index.css
```

Then restore the font link in `web/index.html` and the band colours in
`web/src/lib/format.ts` from the branch. The screenshot `home-v2.jpg` shows the look.

| Token | Value |
|---|---|
| Paper | `#F2EEE2` |
| Cream | `#FAF7EE` |
| Ink | `#2A2E22` |
| Olive | `#4A5638` |
| Bark | `#333C26` |
| Clay | `#D89A6E` |
| Clay deep | `#8E4F31` |
| Safe | `#4C7A4B` |
| Caution | `#B07C2C` |
| High risk | `#B1503E` |
