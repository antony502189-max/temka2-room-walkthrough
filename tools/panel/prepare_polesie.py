"""Generate wall UV textures and relief profiles from the chosen Polesie photograph.
Usage: python prepare_polesie.py /path/to/polesie.png (Pillow and NumPy).
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

out = Path(__file__).resolve().parents[2] / "assets/polesie"
photo = Image.open(sys.argv[1]).convert("RGB")
if photo.size != (1759, 894):
    raise ValueError("The traced composition uses the 1759 × 894 source image.")
photo.save(out/"study.webp",quality=90,method=6)

width, height = 1536, 694
corners = [(0, 0), (width, 0), (width, height), (0, height)]
wall = [(214, 106), (1446, 137), (1446, 578), (216, 672)]
a, b = [], []
for (x, y), (sx, sy) in zip(corners, wall):
    a.extend([[x,y,1,0,0,0,-sx*x,-sx*y],[0,0,0,x,y,1,-sy*x,-sy*y]])
    b.extend([sx,sy])
transform = np.append(np.linalg.solve(a, b), 1).reshape(3,3)
inverse = np.linalg.inv(transform)

def uv(pixel):
    u, v, q = inverse @ [*pixel, 1]
    return [round(float(u/q/width), 6), round(float(1-v/q/height), 6)]

# Outlines of the three birds, traced on a 3x enlargement of the source crop.
birds = [
    [(49,459),(88,443),(80,440),(111,426),(107,420),(94,407),(83,374),(57,353),(78,360),(55,345),(81,355),(60,333),(85,351),(71,328),(94,350),(86,329),(106,354),(135,368),(151,391),(163,402),(188,412),(199,405),(210,399),(222,399),(226,406),(265,420),(224,413),(205,416),(176,425),(147,437),(108,443),(62,460)],
    [(301,379),(351,350),(341,344),(377,324),(388,315),(377,309),(358,276),(342,243),(319,222),(306,215),(300,205),(329,215),(290,192),(327,205),(290,185),(331,199),(297,169),(339,196),(309,157),(349,193),(335,159),(357,187),(376,210),(408,225),(424,251),(436,280),(451,295),(475,305),(492,308),(502,302),(512,292),(522,291),(535,295),(537,302),(597,320),(533,308),(511,311),(496,320),(469,325),(449,337),(415,342),(386,348),(369,349),(313,379)],
    [(648,315),(714,281),(706,272),(728,263),(706,264),(769,237),(764,231),(739,210),(721,185),(708,155),(691,130),(676,119),(642,102),(649,98),(683,106),(636,82),(642,79),(691,99),(637,65),(642,62),(702,97),(647,46),(652,44),(714,95),(667,33),(672,34),(726,94),(697,36),(702,36),(737,88),(754,102),(785,119),(805,140),(816,166),(841,196),(861,207),(885,217),(905,220),(922,216),(942,201),(953,197),(965,199),(975,205),(979,211),(1050,229),(1048,233),(974,219),(952,217),(939,224),(912,236),(882,243),(858,254),(819,266),(796,268),(770,277),(748,280),(673,320),(656,324),(713,290),(655,318)]
]
bird_uv = [[uv((950+x/3,210+y/3)) for x,y in bird] for bird in birds]
# Both edges of the sheet are sampled independently in source pixels.
rails = [(214,434,470),(270,434,468),(345,439,471),(424,454,489),(508,479,516),
         (595,508,544),(681,535,568),(765,555,583),(849,569,591),(929,571,588),
         (1005,562,579),(1087,548,565),(1171,526,547),(1251,496,518),
         (1320,469,492),(1385,451,479),(1446,441,471)]
rail_uv = [[uv((x,top)),uv((x,bottom))] for x,top,bottom in rails]
# Remove the reference render's own soffits and the light baked around them.
# Reuse subtle plaster grain across the top and protect the selected bird silhouettes.
bird_mask = Image.new("L", photo.size)
for bird in birds:
    ImageDraw.Draw(bird_mask).polygon([(950+x/3,210+y/3) for x,y in bird], fill=255)
source_rgb = np.asarray(photo, dtype=float)
rows, cols = np.indices(source_rgb.shape[:2])
swatch = source_rgb[240:273,730:785]
grain = swatch[rows % len(swatch),cols % swatch.shape[1]] - swatch.mean(axis=(0,1))
plaster = np.clip(np.array([221,187,154])+grain*.5,0,255)
blend = np.clip((292-rows)/65,0,1)
blend *= 1-np.asarray(bird_mask.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1)),dtype=float)/255
surface = Image.fromarray((source_rgb*(1-blend[:,:,None])+plaster*blend[:,:,None]).astype("uint8"))
rect = surface.transform((width,height), Image.Transform.PERSPECTIVE,
                         transform.flatten()[:8], Image.Resampling.BICUBIC)
rect.save(out/'panorama.webp', quality=97, method=6)
# Reconstruct the concealed wall underneath the relief from neighbouring wall pixels.
mask = Image.new("L",rect.size)
draw = ImageDraw.Draw(mask)
def pixels(points):
    return [(u*width,(1-v)*height) for u,v in points]
for bird in bird_uv:
    draw.polygon(pixels(bird),fill=255)
draw.polygon(pixels([pair[0] for pair in rail_uv]+[pair[1] for pair in reversed(rail_uv)]),fill=255)
mask = mask.filter(ImageFilter.MaxFilter(5))
m = np.asarray(mask)
rgb = np.array(rect)
for x in range(width):
    edges = np.diff(np.pad((m[:,x]>0).astype(int),(1,1)))
    for start, stop in zip(np.flatnonzero(edges==1),np.flatnonzero(edges==-1)):
        lo = rgb[max(start-3,0):max(start,1),x].mean(axis=0)
        hi = rgb[min(stop,height-1):min(stop+3,height),x].mean(axis=0)
        rgb[start:stop,x] = np.linspace(lo,hi,stop-start)
Image.composite(Image.fromarray(rgb), rect, mask.filter(ImageFilter.GaussianBlur(1))).save(out/'wall.webp',quality=95,method=6)
(out/'profiles.json').write_text(json.dumps({'birds':bird_uv,'river':rail_uv},separators=(',',':'))+'\n')
