# waku

Frames for screenshots and screen recordings.

- **Browser** (`/browser`) recreates Arc's portrait capture: a page screenshot in a glass border on a wallpaper, hue gradient or black, with Arc's 384/4320 margin.
- **iPhone** (`/iphone`) puts images and screen recordings in an iPhone and exports a PNG or a 60 fps MP4.

```bash
pnpm install
pnpm dev
```

## Device bezels

Without bezel images the iPhone tool draws its own frames. For Apple's, download the product bezels from [Apple Design Resources](https://developer.apple.com/design/resources/) and copy the portrait PNGs into `public/devices` with their original names:

- `iPhone 17 Pro - Cosmic Orange - Portrait.png`
- `iPhone 17 Pro - Deep Blue - Portrait.png`
- `iPhone 17 Pro - Silver - Portrait.png`
- `iPhone 17 Pro Max - Cosmic Orange - Portrait.png`
- `iPhone 17 Pro Max - Deep Blue - Portrait.png`
- `iPhone 17 Pro Max - Silver - Portrait.png`
- `iPhone Air - Space Black - Portrait.png`
- `iPhone Air - Cloud White - Portrait.png`
- `iPhone Air - Light Gold - Portrait.png`
- `iPhone Air - Sky Blue - Portrait.png`
- `iPhone 17 - Black - Portrait.png`
- `iPhone 17 - White - Portrait.png`
- `iPhone 17 - Mist Blue - Portrait.png`
- `iPhone 17 - Sage - Portrait.png`
- `iPhone 17 - Lavender - Portrait.png`
- `iPhone 16 Pro - Black Titanium - Portrait.png`
- `iPhone 16 Pro - White Titanium - Portrait.png`
- `iPhone 16 Pro - Natural Titanium - Portrait.png`
- `iPhone 16 Pro - Desert Titanium - Portrait.png`
- `iPhone 16 Pro Max - Black Titanium - Portrait.png`
- `iPhone 16 Pro Max - White Titanium - Portrait.png`
- `iPhone 16 Pro Max - Natural Titanium - Portrait.png`
- `iPhone 16 Pro Max - Desert Titanium - Portrait.png`
- `iPhone 16 - Black - Portrait.png`
- `iPhone 16 - White - Portrait.png`
- `iPhone 16 - Pink - Portrait.png`
- `iPhone 16 - Teal - Portrait.png`
- `iPhone 16 - Ultramarine - Portrait.png`

The screen area and corner radius are found from each image's transparent screen, so any bezel PNG can also be added from the tool with **Upload frame**.
