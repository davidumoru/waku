# waku

Frames for screenshots and screen recordings.

- **Browser** (`/browser`) recreates Arc's portrait capture: a page screenshot in a glass border on a wallpaper, hue gradient or black, with Arc's 384/4320 margin.
- **iPhone** (`/iphone`) puts images and screen recordings in an iPhone and exports a PNG or a 60 fps MP4.

```bash
pnpm install
pnpm dev
```

## Device bezels

Without bezel images the iPhone tool draws its own frames. For Apple's, download the iPhone product bezels from [Apple Design Resources](https://developer.apple.com/design/resources/) (iPhone 16, 17, 18 and Duo), open each disk image and copy the `Portrait.png` files from its `PNG` folder into `public/devices`, keeping their names:

```sh
for f in ~/Downloads/Bezel-iPhone-*.dmg; do
  m=$(mktemp -d); hdiutil attach -readonly -nobrowse -mountpoint "$m" "$f" >/dev/null
  find "$m/PNG" -name '*Portrait.png' -exec cp {} public/devices/ \;
  hdiutil detach -quiet "$m"
done
```

Apple's license doesn't allow redistributing the bezels, so `public/devices/*.png` is gitignored. The screen shape is read from each image's transparent screen, so any other bezel PNG can be added from the tool with **Upload frame**.
