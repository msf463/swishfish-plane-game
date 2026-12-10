# SwishFish: The Plane Game (Modern HTML5 Edition)

A faithful, modernized HTML5 Canvas + Web Audio recreation of **SwishFish v3.2.1** (*The Plane Game*, originally built in Objective-C / Cocos2d for iOS).

## What Was Recreated & Modernized
- **Full Core Gameplay Loop:** Vertical scrolling over the tropical archipelago (Aztec step-pyramids, island villages, palm islets, animated surf & caustics), altitude-jump cloud vaulting, fuel & red Reserve Token management, progressive speed/spawn ramp (`Fast` & `Super Fast`), and all 5 classic coin formations (Arrow, Diamond, Heart, Twin Columns, Circle).
- **All 7 Cloud Personalities × 3 Sizes + Storm Clouds:** Deadpan, Smirk, Happy, Sleepy, Laughing, Lashes, and Joyful clouds drifting horizontally past 1,000 points — plus animated Lightning Storm Clouds past 3,500 points (zaps multiplier to `×00`, or triggers **+2s + Coin Magnet** when smashed with Power Pack!).
- **All 4 Playable Crafts:** Wishe Plane, Hot Air Balloon, Unidentified UFO, and Pretty In Pink (now with dedicated pink power-up finishes!).
- **Complete Store & Hangar:** All 5 × 5 Power-Up Upgrades (Jet Jump, Small Plane, Wind Control, Power Pack, Cool Down), all 3 single-run Utilities (Larger Tank, Longer Jump, Double Tokens), modernized Free Bonus Grants (replacing 2011 ads/social/SMS gates), Interactive 4-Task Tutorial, 3-Page Guide, and all 40 Trophies with live unlock banners.
- **Dual-Mode Audio:** Plays the original 2011 iPhone soundtrack & SFX (`assets/audio/`) by default, with a one-tap switch in **The Hangar** to a 100% self-contained Web Audio synthesizer.
- **Desktop + Mobile/iPhone Controls:** Drag or `A`/`D`/`←`/`→` to steer, Tap/Release or `Space` to Jump, Swipe Up or `E`/`Shift` for Power Pack, Shake or `Q`/`F` for Wind Gust, plus iOS 13+ `DeviceOrientationEvent` Tilt & `DeviceMotionEvent` Shake support.

## Running Locally
Serve the folder with any static HTTP server:
```bash
python3 -m http.server 8080
```
Then open `http://localhost:8080`.

## Moving to iPhone Later
Because the game uses zero external runtime dependencies and includes `manifest.json` + iOS safe-area/touch/motion support, you have two easy paths to iPhone:
1. **Instant Play on iPhone (PWA):** Host the folder (GitHub Pages, Netlify, Vercel) and tap **Share → Add to Home Screen** in Safari for full-screen native-like play with tilt & shake.
2. **App Store Native Wrapper (Capacitor):** Wrap this exact folder with `@capacitor/ios` (`npx cap init`, `npx cap add ios`, `npx cap open ios`) to compile a native Xcode IPA with zero gameplay rewrite.
