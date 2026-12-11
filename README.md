# Cyber Dolphin Canvas

Procedural low-poly wireframe dolphin built purely on **HTML5 2D Canvas**. The dolphin rises from the **deep ocean**, leaps through the **shallow coast**, flicks its tail through a headline word (the word changes color for one second), then dives back into the deep.

**Zero dependencies. Zero WebGL. Zero 3D model downloads. One ~26 KB file.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages-0891b2?style=flat-square)](https://szamanhmm.github.io/Cyber-Dolphin-Canvas/)
[![License: MIT](https://img.shields.io/badge/License-MIT-0f172a?style=flat-square)](./LICENSE)
[![Author](https://img.shields.io/badge/Author-C4U_TECH_%C2%B7_Saifuz_Zaman-0891b2?style=flat-square)](https://c4utech.com)

![Cyber Dolphin Canvas animated demo](./assets/demo.gif)

Sibling project: [Cyber-Hummingbird-Canvas](https://github.com/szamanhmm/Cyber-Hummingbird-Canvas).

## Features

- **Deep-to-shallow depth effect:** small, dim, deep-blue dolphin in the deep; large, bright cyan in the shallows. Bubbles trail it in the deep.
- **Real tail-touch detection:** the tail tip position is tested against the target word's bounding box every frame. On contact `onTargetTouch(true)` fires; after `touchHoldMs` (default 1000 ms) `onTargetTouch(false)` fires. A ripple ring and spark burst play at the contact point.
- **Auto-aimed flight path:** the path is rebuilt from your layout (target word, stage element) on load and on resize, and solved so the tail lands on the word.
- **Day and Night themes** via `setTheme('light' | 'dark')`.
- **Accessible:** canvas is `aria-hidden` and `pointer-events: none`; `prefers-reduced-motion` shows a still dolphin and never changes the word.
- **Loop mode** with configurable delay.

## Quick start

```bash
git clone https://github.com/szamanhmm/Cyber-Dolphin-Canvas.git
cd Cyber-Dolphin-Canvas
npx serve .      # or: python -m http.server
```

## Usage

```html
<section id="hero" style="position:relative;overflow:hidden">
  <h1>Ship Software That Makes <span id="word">Waves.</span></h1>
  <div id="stage"></div>   <!-- region of the hero where the ocean is -->
</section>

<script src="./cyber-dolphin.js"></script>
<script>
  var dolphin = createCyberDolphin({
    container: document.getElementById('hero'),
    stageEl: document.getElementById('stage'),
    targetEl: document.getElementById('word'),
    theme: 'dark',
    loop: true,
    onTargetTouch: function (active) {
      document.getElementById('word').classList.toggle('touched', active);
    },
  });
</script>
```

Keep hero copy above the canvas with `position: relative; z-index: 30` (canvas default `z-index` is 20).

## Options

| Option | Default | Description |
| --- | --- | --- |
| `container` | required | Positioned element the canvas fills. |
| `targetEl` | none | Element the tail touches. |
| `stageEl` | right 40% of container | Ocean region; dolphin rises from and returns to its bottom. |
| `theme` | `'dark'` | `'dark'` or `'light'`. |
| `onTargetTouch(active)` | noop | `true` on touch, `false` after `touchHoldMs`. |
| `touchHoldMs` | `1000` | How long the touch state is held. |
| `loop` / `loopDelayMs` | `false` / `5000` | Replay automatically. |
| `autoStart` | `true` | Start on creation. |
| `zIndex` | `20` | Canvas z-index. |

Returns `{ replay(), setTheme(theme), renderAt(seconds), destroy() }`. `renderAt` draws a single still frame (useful for screenshots and tests).

## License & Attribution

Licensed under the [MIT License](./LICENSE). You are free to copy, customize, and ship this in personal or commercial projects—just keep the copyright and license header intact in the source file.

Public credit is not required, though a shoutout to [C4U TECH](https://c4utech.com) (Saifuz Zaman) is always appreciated. If this saved you build time or inspired your hero section, consider leaving a [Star on GitHub](https://github.com/szamanhmm/Cyber-Dolphin-Canvas)!
