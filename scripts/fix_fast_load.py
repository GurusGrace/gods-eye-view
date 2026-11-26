import pathlib

p = pathlib.Path(r'D:\Tools\repos\gods-eye-view\src\data\localGeojsonCore.js')
txt = p.read_text(encoding='utf-8').replace('\r\n', '\n')

# 1. Increase time-slice budget from 12ms to 48ms so 10 concurrent layers finish parsing & building 4x faster without starving setTimeout(0)
txt = txt.replace('nowMs - sliceStartMs >= 12', 'nowMs - sliceStartMs >= 48')
txt = txt.replace('_nowBuildMs - _buildSliceStartMs >= 12', '_nowBuildMs - _buildSliceStartMs >= 48')

# 2. Restore the local radius gate for bulk overview points at 1,500 km (instead of Infinity) so 200,000+ billboards don't stall every preRender frame
txt = txt.replace(
    'const maxLocalRadiusM = Number.POSITIVE_INFINITY;',
    'const maxLocalRadiusM = Number.isFinite(cameraHeightM) && cameraHeightM >= 0 && cameraHeightM < 800_000\n                ? Math.max(850_000, cameraHeightM * 5)\n                : Number.POSITIVE_INFINITY;'
)
txt = txt.replace(
    'const maxDetailRangeM = Number.POSITIVE_INFINITY;',
    'const maxDetailRangeM = Number.isFinite(walkCamH) && walkCamH >= 0 && walkCamH < 800_000\n              ? Math.max(850_000, walkCamH * 6)\n              : Number.POSITIVE_INFINITY;'
)

p.write_text(txt, encoding='utf-8')
print('Optimized localGeojsonCore.js batch time-slicing (48ms) and 850km smooth LOD radius!')
