# Campus landscape

## Reference and interpretation

The planted ground uses the existing campus cover survey, road and building clearances, water outlines and measured tree sizes. The [field notes](field-notes.md) describe that survey. Aerial clips 0001 around 02:40 and 03:10, 0002 around 01:00 and 0007 around 01:30 show the raised canopy of the avenue. Clips 0003 around 00:50 and 0005 around 01:30 show patches of dry soil on the verges. Clip 0020 around 01:15–03:05 gives the broader setting of the lake. No original aerial footage or map photographs are included in the landscape assets.

| Reference | Scene details |
| --- | --- |
| [Campus walk, 14:01](https://www.youtube.com/watch?v=sjx7twoQCF8&t=841s) and [14:30](https://www.youtube.com/watch?v=sjx7twoQCF8&t=870s) | Tall, narrow crowns, pale lower trunks, mown park lawns and a blue fountain rail. |
| [Approach to the lake, 17:31](https://www.youtube.com/watch?v=sjx7twoQCF8&t=1051s) | Tall grasses, vines, dense ground cover and young palms at the shaded bank. |
| [Lake, around 19:50](https://www.youtube.com/watch?v=sjx7twoQCF8&t=1190s) | Green water, stone pitching, rusted posts and mesh, geese and the nearby ECO TRACK-1 label. |

The main lake follows the [mapped water outline](https://www.openstreetmap.org/way/258375013). The fence section, lamp positions, sign, perches and individual birds are estimates. The separate ornamental pond near the academic buildings has a decorative rim and themed jets in Spring and the festival mode. The architecture model supplies the actual Central Park fountain and the pool surround. Flocks, butterflies, seasonal blossom, snow and the farms beyond the survey are artistic additions. The white birds in flight draw on [regional wetland observations](https://www.nieindia.org/Journal/index.php/ijees/article/download/2671/755#page=4). There is no campus wildlife census behind their paths or numbers.

## Assets

The [Poly Haven CC0 license](https://polyhaven.com/license) covers the following source maps.

| Source | Use |
| --- | --- |
| [Cloud Layers](https://polyhaven.com/a/cloud_layers) by Greg Zaal | Day sky, cropped above the visible landscape |
| [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky) by Greg Zaal and Jarod Guest | Morning light |
| [Industrial Sunset Pure Sky](https://polyhaven.com/a/industrial_sunset_puresky) by Sergej Majboroda and Jarod Guest | Dusk light |
| [Tree Bark 03](https://polyhaven.com/a/tree_bark_03) by Rob Tuytel | Bark luminance and two normal components in one texture |
| [Leafy Grass](https://polyhaven.com/a/leafy_grass) by Charlotte Baglioni | Lawn colour and normal |

The terrain and shore reuse the existing [ambientCG Ground103](https://ambientcg.com/view?id=Ground103) colour and normal maps. Code draws the foliage masks, tree silhouettes, reeds, wire mesh and sign lettering. The sky uses local hemisphere maps with a moving sun, wind, cloud cover and a separate painted palette. These sources provide materials and lighting only.

To rebuild the bundled WebP files, put the three original 4K HDR files and both 1K diffuse and OpenGL normal JPEG pairs in one directory. Install project dependencies and ImageMagick 7 with WebP support, then run `node tools/nature-textures.mjs /path/to/sources`. The script checks source digests before encoding. The app fetches only the selected resolution of the sky and turf maps.

## Rendering and checks

Nearby trees use branches, textured bark and leaf sprays. Folded leaves grow from selected spray centres. Seeded ground patches add pebbles and fallen leaves on bare earth, under trees and near kerbs. Far trees reuse the same bough positions with a cutout for each group of leaves. Grass, flowers and hedge details are limited to nearby planted patches.

The lake and swimming pool share one reflection buffer. It updates only near a visible water surface, drawing the sky, nearby tree silhouettes and a selection of waterside objects. Other ponds use analytic lighting. Distant reflections can omit buildings, people and other dynamic objects.

Run `node --test tools/nature-tests.mjs` for CPU checks of grass and flower placement, tile reuse, distance culling, tree geometry and the survey boundary.

For visual checks, start the app on port 5189 and run the following commands from the project directory. Set `URL` to change the origin or `OUT` to redirect the screenshots.

```sh
node tools/nature-check.mjs --bench --motion eye h8 grass lake pool jets sunset night rain snow painted drone overview
node tools/nature-check.mjs --phone --bench --motion eye h8 lake grass pool drone
node tools/nature-check.mjs --details --walk leaf mulch mulchAutumn bark
```

The test checks loaded texture profiles, WebGL errors, active water reflections, seasonal jets, the painted palette and reduced motion. Timings measure 20 fixed camera frames with GPU synchronisation. The detail check also samples 16 frames each with the near meshes off, on, on and off. The walk check moves the camera through nearby patches and verifies that the same plants appear on return. The phone run simulates a smaller touch viewport and low graphics settings on the host GPU. It cannot measure heat, battery consumption or frame rate on a physical handset.
