# Manan brand assets

Everything here is the Manan identity. Vectors for the interface, one photograph
for anything that needs a real object.

| File | What it is | Use it for |
|---|---|---|
| `manan-mark.svg` | The म with the fountain pen as its headstroke. Square-safe. | App icon, avatar, small placements |
| `manan-wordmark.svg` | मनन with the pen forming the headstroke across all three letters | Wide lockups, footer, print |
| `manan-logo.jpg` | 1493×640 photograph: a brass fountain pen resting on the word as its line | Social, press, decks, splash |
| `manan-logo-1200.jpg`, `manan-logo-640.jpg` | Resized copies of the above | Web, email, thumbnails |
| `engraving-bg-3-8.svg`, `.png` | Bhagavad Gītā 3.8 as shaped vector letterforms | Engraving plates, print detail |

## The rules the mark follows

- The headstroke — the line joining the Devanagari letters — **is** the pen. It
  never sits above the letters as a separate stroke.
- Two inks and one accent only: ink `#191827`, indigo `#1F1D52`, saffron `#C9862B`
  on paper `#FAF7F0`. No gradients, no glow, no shadow on the type.
- The letterforms come from the site's own Tiro Devanagari face, so the mark and
  the typography belong to one system.
- Minimum size: 24 px for the mark. Below that the pen detail closes up — use the
  favicon, which drops the engraving lines.

## Source

The vector marks were generated from the project's `TiroDevanagariHindi-Wordmark`
outlines with fontTools, and the engraving plate was shaped with HarfBuzz so every
conjunct is correct. Regenerating them means re-running that pipeline rather than
editing the paths by hand.
