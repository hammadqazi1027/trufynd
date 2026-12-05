# Saved theme — “Forest v1”

This folder is a snapshot of the original dark-forest + gold theme. The complete
application at that point is also preserved on the git branch:

```bash
git fetch origin
git checkout theme/forest-v1
```

To restore the theme on top of newer code, copy these two files back:

```bash
cp docs/themes/forest-v1/tailwind.config.v1.js web/tailwind.config.js
cp docs/themes/forest-v1/index.v1.css web/src/index.css
```

Then update the two hex values in `web/src/lib/format.ts` (`BAND_META`) and
`web/index.html` (`theme-color`) if you want the exact original palette.

| Token | Value |
|---|---|
| Paper | `#F6F2E9` |
| Cream | `#FCFAF5` |
| Ink | `#12231C` |
| Forest | `#0E3F35` |
| Gold | `#C68A37` |
| Safe | `#187A52` |
| Caution | `#A96808` |
| High risk | `#B23A30` |

The screenshot `home-v1.jpg` shows the original look.
