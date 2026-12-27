# waku

Frames for screenshots and screen recordings.

- **Browser** (`/browser`) recreates Arc's portrait capture: a page screenshot in a glass border on a wallpaper, hue gradient or black, with Arc's 384/4320 margin.
- **iPhone** (`/iphone`) puts images and screen recordings in an iPhone and exports a PNG or a 60 fps MP4.

```bash
pnpm install
pnpm dev
```

## Device bezels

The iPhone frames in `public/devices` are Apple's product bezels from [Apple Design Resources](https://developer.apple.com/design/resources/), converted to WebP. They belong to Apple, are covered by Apple's license rather than this repository's, and aren't for reuse outside this tool. To add or refresh them, open each `Bezel-iPhone-*.dmg` and convert the portrait PNGs, keeping their names:

```sh
for f in ~/Downloads/Bezel-iPhone-*.dmg; do
  m=$(mktemp -d); hdiutil attach -readonly -nobrowse -mountpoint "$m" "$f" >/dev/null
  find "$m/PNG" -name '*Portrait.png' -exec sh -c 'cwebp -quiet -q 90 -alpha_q 100 -exact -m 6 "$1" -o "public/devices/$(basename "${1%.png}").webp"' _ {} \;
  hdiutil detach -quiet "$m"
done
```

Any other bezel PNG can be added from the tool with **Upload frame**; its screen is found from the transparent area.
