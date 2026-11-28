"""Rectify the supplied perspective into wall-local UV, and trace separate relief meshes.
Run from any directory with Python, Pillow and NumPy. Pixel coordinates refer to concept.png.
"""
from pathlib import Path
from PIL import Image
import numpy as np, json
root=Path(__file__).resolve().parents[2]/'assets/belarus/reference'
src=Image.open(root/'concept.png').convert('RGB')
src.thumbnail((1976,796))
src.save(root/'comparison.webp',quality=88,method=6)
# Four corners in image order TL,TR,BR,BL. Actual plinths remain part of the GLB.
data={
'left': dict(quad=[[51,341],[468,315],[468,631],[51,602]], size=(1370,490),
  waves=[
  [[52,414,4],[108,405,6],[177,385,8],[239,365,7],[300,354,7],[351,354,7],[412,366,8],[468,389,6]],
  [[52,551,9],[101,550,9],[148,538,8],[199,508,7],[250,475,6],[302,455,4],[344,453,4],[383,465,4],[425,477,4],[468,481,4]],
  [[52,553,5],[100,552,4],[151,553,5],[205,559,5],[263,579,5],[328,599,5],[388,606,4],[431,599,4],[468,588,4]]],
  relief=[[[138,405],[194,401],[209,427],[204,461],[181,478],[151,473],[138,448]],[[266,388],[287,371],[313,371],[329,387],[329,428],[307,454],[274,449],[261,419]],[[379,396],[411,382],[435,391],[452,410],[447,446],[418,465],[386,454],[377,433]]]),
'right':dict(quad=[[786,295],[1965,209],[1965,732],[786,656]],size=(1560,530),
 waves=[
 [[786,388,11],[861,350,9],[939,321,8],[1031,302,7],[1130,291,7],[1236,293,8],[1345,307,7],[1431,311,7],[1520,291,8],[1608,263,8],[1703,250,8],[1776,248,6],[1822,255,7],[1850,266,5]],
 [[786,545,10],[875,567,9],[977,594,9],[1082,620,9],[1173,635,10],[1259,632,10],[1376,605,12],[1507,570,14],[1632,530,16],[1755,483,17],[1849,458,16]],
 [[786,541,4],[867,518,5],[942,500,5],[997,506,5],[1089,549,5],[1196,596,5],[1286,620,4],[1401,614,5],[1504,610,6],[1604,611,8],[1690,621,8],[1800,638,10],[1897,661,15],[1965,674,18]]],
 relief=[[[897,380],[925,353],[956,357],[982,375],[990,419],[979,447],[949,463],[915,460],[896,439]],[[1057,352],[1080,335],[1100,331],[1134,343],[1150,360],[1147,408],[1133,433],[1096,443],[1063,426],[1052,394]],[[1430,341],[1460,331],[1477,316],[1503,316],[1505,328],[1539,333],[1555,363],[1551,404],[1533,426],[1485,437],[1445,426],[1429,403]],[[1655,322],[1666,294],[1710,289],[1765,296],[1773,314],[1763,331],[1786,350],[1780,386],[1743,415],[1715,422],[1666,410],[1646,381],[1644,348]],[[1155,426],[1190,416],[1204,383],[1220,379],[1226,347],[1253,329],[1290,338],[1322,338],[1342,352],[1345,383],[1363,400],[1385,433],[1375,453],[1357,458],[1362,486],[1342,510],[1338,536],[1304,529],[1279,531],[1246,516],[1226,523],[1205,513],[1164,525],[1156,495],[1162,468]]])}
def homography(source,target):
    a=[];b=[]
    for (x,y),(u,v) in zip(source,target):
        a.extend(([x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]));b.extend([u,v])
    return np.append(np.linalg.solve(a,b),1).reshape(3,3)
out={}
for key,p in data.items():
    w,h=p['size'];corners=[(0,0),(w,0),(w,h),(0,h)]
    mat=homography(corners,p['quad']);inv=np.linalg.inv(mat)
    def uv(x,y):
        u,v,q=inv@[x,y,1];return [round(float(u/q/w),6),round(float(1-v/q/h),6)]
    out[key]={'tracks':[[[uv(x,y-hh),uv(x,y+hh)] for x,y,hh in samples] for samples in p['waves']],
              'relief':[[uv(x,y) for x,y in poly] for poly in p['relief']]}
# Move the last left-hand shield clear of the projecting door pier in the approach view.
# Reserve the final 0.65 m of the recess for the trailing ends of the curves.
def clear_pier(u):
    return u*.885 if u<=.94 else .94*.885+(u-.94)*(1-.94*.885)/.06
for rail in out['left']['tracks']:
    for pair in rail:
        for point in pair:point[0]=clear_pier(point[0])
for island in out['left']['relief']:
    for point in island:point[0]=clear_pier(point[0])
(root/'traces.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
from PIL import ImageDraw, ImageFilter
for key,p in data.items():
    w,h=p['size']
    im=src.transform((w,h),Image.Transform.PERSPECTIVE,homography([(0,0),(w,0),(w,h),(0,h)],p['quad']).flatten()[:8],Image.Resampling.BICUBIC)
    if key=='left':
        join=int(w*.94);end=int(w*clear_pier(.94))
        shrunk=im.crop((0,0,join,h)).resize((end,h),Image.Resampling.LANCZOS)
        extended=im.crop((join,0,w,h)).resize((w-end,h),Image.Resampling.BICUBIC)
        im.paste(shrunk,(0,0));im.paste(extended,(end,0))
    im.save(root/(key+'.webp'),quality=96,method=6)
    mask=Image.new('L',(w,h));draw=ImageDraw.Draw(mask)
    def pixels(points):return [(round(u*w),round((1-v)*h)) for u,v in points]
    for poly in out[key]['relief']:draw.polygon(pixels(poly),fill=255)
    for rail in out[key]['tracks']:
        draw.polygon(pixels([pair[0] for pair in rail]+[pair[1] for pair in reversed(rail)]),fill=255)
    # Grow neighbouring unmasked surface colour behind the relief; preserve edge overlap for oblique views.
    small=(w//3,h//3)
    mask=mask.filter(ImageFilter.MinFilter(9))
    keep=1-np.asarray(mask.resize(small,Image.Resampling.NEAREST),dtype=float)/255
    rgb=np.asarray(im.resize(small),dtype=float)
    for step in range(110):
        if keep.min()>.5:break
        padded=np.pad(keep,1,mode='edge');v=np.pad(rgb*keep[:,:,None],((1,1),(1,1),(0,0)),mode='edge')
        count=padded[1:-1,:-2]+padded[1:-1,2:]+padded[:-2,1:-1]+padded[2:,1:-1]
        vals=v[1:-1,:-2]+v[1:-1,2:]+v[:-2,1:-1]+v[2:,1:-1]
        fill=(keep<.5)&(count>.5)
        rgb[fill]=vals[fill]/count[fill,None];keep[fill]=1
    clean=Image.fromarray(rgb.clip(0,255).astype('uint8')).resize((w,h),Image.Resampling.BICUBIC)
    Image.composite(clean,im,mask.filter(ImageFilter.GaussianBlur(1))).save(root/(key+'-back.webp'),quality=94)
