# Marker artwork — 3D set

Two sources:

**1. Photoreal isometric renders (owner-supplied set)** — used for the seven
mapped source classes. Full-resolution transparent PNGs (1145–1536 px), dropped
in unchanged; the runtime downsamples them smoothly to a 512 px sprite with the
globe's own compositor. Originals kept at `C:\Users\jasde\alexandra\globe\assets`.

| kind | asset |
| --- | --- |
| facility | healthcare-building-realistic.png |
| water | dam-realistic.png |
| network | network-tower-realistic.png |
| gap | access-gap-realistic.png |
| population | population-realistic.png |
| travel | travel-time-realistic.png |
| hazard | hazard-symbol-realistic.png |

**2. Microsoft Fluent Emoji 3D (MIT)** — only for the kinds the photoreal set
does not cover. Copyright (c) Microsoft Corporation.
- Source: https://github.com/microsoft/fluentui-emoji (assets/*/3D/*_3d.png)
- Licence: https://github.com/microsoft/fluentui-emoji/blob/main/LICENSE
- Modified: resampled 256 -> 448 px (lanczos3) and lightly sharpened.

| kind | asset | emoji |
| --- | --- | --- |
| flame | fire_3d.png | Fire |
| censor | eye_3d.png | Eye |
| aircraft | plane_3d.png | Airplane |
| vessel | ship_3d.png | Ship |

All of these are generic symbols, never evidence of a selected site's actual
design.
