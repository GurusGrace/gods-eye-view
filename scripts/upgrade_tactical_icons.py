import pathlib

p = pathlib.Path(r'D:\Tools\repos\gods-eye-view\src\caregap\layerMarkerGlyph.js')
lines = p.read_text(encoding='utf-8').splitlines()
for i, l in enumerate(lines):
    if 'const pill =' in l:
        lines[i + 1] = '      ? `<rect x="16.8" y="0.8" width="14.4" height="9.8" rx="4.9" fill="#07101f" stroke="${color}" stroke-width="1.45"/><text x="24" y="7.6" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="6.2" font-weight="800">${pillLabel}</text>`'
    if 'const svg = `<svg' in l:
        lines[i] = '    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 32 32"><defs><radialGradient id="g" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${color}" stop-opacity=".35"/><stop offset="68%" stop-color="#0b192c" stop-opacity=".95"/><stop offset="100%" stop-color="#060d18" stop-opacity=".98"/></radialGradient></defs><circle cx="16" cy="16" r="15.2" fill="${color}" fill-opacity=".24"/><rect x="3.2" y="3.2" width="25.6" height="25.6" rx="6.8" fill="#060d18" fill-opacity=".96"/><rect x="4" y="4" width="24" height="24" rx="6.2" fill="url(#g)" stroke="${color}" stroke-width="1.9"/><rect x="5.6" y="5.6" width="20.8" height="20.8" rx="4.8" fill="none" stroke="#ffffff" stroke-width=".65" stroke-opacity=".3"/><path d="M2.2 8.2V4.6A2.4 2.4 0 0 1 4.6 2.2H8.2M23.8 2.2H27.4A2.4 2.4 0 0 1 29.8 4.6V8.2M2.2 23.8V27.4A2.4 2.4 0 0 0 4.6 29.8H8.2M23.8 29.8H27.4A2.4 2.4 0 0 0 29.8 27.4V23.8" fill="none" stroke="${color}" stroke-width="1.15" stroke-linecap="round" stroke-opacity=".9"/><circle cx="16" cy="16" r="9" fill="${color}" fill-opacity=".28"/><g>${glyph}</g>${pill}</svg>`;'
p.write_text('\n'.join(lines) + '\n', encoding='utf-8')
print('Upgraded layerMarkerGlyph.js to 128x128 ALPR-style Tactical Squircle + Corner Reticle + FIRMS Radial Core!')
