import pathlib

p = pathlib.Path(r'D:\Tools\repos\gods-eye-view\src\data\localGeojsonCore.js')
txt = p.read_text(encoding='utf-8').replace('\r\n', '\n')

# 1. Remove the 250km hiding radius so all visible hemisphere icons appear at every zoom level
txt = txt.replace(
    "const maxLocalRadiusM = Number.isFinite(cameraHeightM) && cameraHeightM >= 0 && cameraHeightM < 400_000\n                ? Math.max(250_000, cameraHeightM * 4)\n                : Number.POSITIVE_INFINITY;",
    "const maxLocalRadiusM = Number.POSITIVE_INFINITY;"
)
txt = txt.replace(
    "const maxDetailRangeM = Number.isFinite(walkCamH) && walkCamH >= 0 && walkCamH < 400_000\n              ? Math.max(250_000, walkCamH * 5)\n              : Number.POSITIVE_INFINITY;",
    "const maxDetailRangeM = Number.POSITIVE_INFINITY;"
)

# 2. Fix close-up billboard size & scaleByDistance so icons ENLARGE when flying in (like ALPR & CCTV) instead of shrinking to 0.82x
txt = txt.replace(
    "width: 30,\n          height: 30,\n          scaleByDistance: new Cesium.NearFarScalar(300, 0.82, 6_000_000, 0.52),",
    "width: 36,\n          height: 36,\n          scaleByDistance: new Cesium.NearFarScalar(350, 1.15, 6_000_000, 0.58),"
)
txt = txt.replace(
    "width: 30,\n                      height: 30,\n                      scaleByDistance: new Cesium.NearFarScalar(\n                        300,\n                        0.82,\n                        6_000_000,\n                        0.52,\n                      ),",
    "width: 36,\n                      height: 36,\n                      scaleByDistance: new Cesium.NearFarScalar(\n                        350,\n                        1.15,\n                        6_000_000,\n                        0.58,\n                      ),"
)

# 3. Boost bulk overview billboard size from 24 to 28 and far scale from 0.32 to 0.52 so overview icons never blur into tiny specks
txt = txt.replace(
    "width: 24,\n                        height: 24,\n                        color: Cesium.Color.WHITE,\n                        scaleByDistance: new Cesium.NearFarScalar(\n                          10_000,\n                          1.05,\n                          8_000_000,\n                          0.32,\n                        ),",
    "width: 28,\n                        height: 28,\n                        color: Cesium.Color.WHITE,\n                        scaleByDistance: new Cesium.NearFarScalar(\n                          2_000,\n                          1.12,\n                          8_000_000,\n                          0.52,\n                        ),"
)

p.write_text(txt, encoding='utf-8')
print('Patched localGeojsonCore.js: removed 250km hiding cutoff + fixed close-up & overview billboard scaling!')
