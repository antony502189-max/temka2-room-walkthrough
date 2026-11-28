import * as T from 'three';
import {panels,construction as spec} from './panel-layout.js';
import traces from '../assets/belarus/reference/traces.json';
import left from '../assets/belarus/reference/left.webp';
import right from '../assets/belarus/reference/right.webp';
import leftBack from '../assets/belarus/reference/left-back.webp';
import rightBack from '../assets/belarus/reference/right-back.webp';
import comparison from '../assets/belarus/reference/comparison.webp';
import brest from '../assets/belarus/symbols/brest.png';
import vitebsk from '../assets/belarus/symbols/vitebsk.png';
import gomel from '../assets/belarus/symbols/gomel.png';
import grodno from '../assets/belarus/symbols/grodno.png';
import minskRegion from '../assets/belarus/symbols/minsk_region.png';
import mogilev from '../assets/belarus/symbols/mogilev.png';
import minskCity from '../assets/belarus/symbols/minsk_city.png';
import map from '../assets/belarus/symbols/map.png';

export function installReference() {
  document.querySelector('#reference-photo').src=comparison;
  const symbols=document.querySelector('#symbol-list');
  for(const [label,url] of [['Брэсцкая вобласць',brest],['Віцебская вобласць',vitebsk],['Гомельская вобласць',gomel],
    ['Гродзенская вобласць',grodno],['Мінская вобласць',minskRegion],['Магілёўская вобласць',mogilev],['Мінск',minskCity],['Карта Беларусі',map]]) {
    const figure=document.createElement('figure'),img=new Image(),caption=document.createElement('figcaption');
    img.src=url;img.alt='';caption.textContent=label;figure.append(img,caption);symbols.append(figure);
  }
}

const pmma=new T.MeshPhysicalMaterial({color:0xffefce,transparent:true,opacity:.28,depthWrite:false,
  roughness:.14,metalness:0,ior:1.49,clearcoat:1,envMapIntensity:.85});
const edgeLight=new T.MeshBasicMaterial({color:0xffe4ac,toneMapped:false});
const metal=new T.MeshStandardMaterial({color:0xb5a085,metalness:.85,roughness:.32});
function add(group,geometry,material,name) {
  const m=new T.Mesh(geometry,material);m.name=name;group.add(m);return m;
}
function mappedFace(group,contour,material,p,z,name){
  const shape=new T.Shape(contour);
  const geometry=new T.ShapeGeometry(shape);
  const pos=geometry.attributes.position,uv=geometry.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/p.width,pos.getY(i)/p.height);
  const mesh=add(group,geometry,material,name);mesh.position.z=z;
  if(material.transparent)mesh.renderOrder=2;
}
function addRibbon(group,rails,p,film,standoff){
  const curves=[0,1].map(side=>new T.CatmullRomCurve3(rails.map(pair=>new T.Vector3(pair[side][0]*p.width,pair[side][1]*p.height,0)),false,'centripetal'));
  const segments=Math.ceil(Math.max(...curves.map(c=>c.getLength()))/spec.moduleLimit);
  for(let n=0;n<segments;n++) {
    const joint=spec.joint/(2*p.width),a=n/segments+(n?joint:0),b=(n+1)/segments-(n<segments-1?joint:0);
    const paths=curves.map(c=>Array.from({length:33},(_,i)=>c.getPoint(a+(b-a)*i/32)));
    const shape=[...paths[0],...paths[1].slice().reverse()].map(v=>new T.Vector2(v.x,v.y));
    const body=add(group,new T.ExtrudeGeometry(new T.Shape(shape),{depth:spec.acrylic,bevelEnabled:false}),pmma,'Акрил 6 мм');
    body.position.z=standoff;body.renderOrder=1;
    // The film's precise optical pattern is sampled in wall coordinates so every section
    // carries the matching reflection, including where the two lower waves intersect.
    mappedFace(group,shape,film,p,standoff+spec.acrylic+.0004,'Гравировка и отражение');
    const line=paths[0].map(v=>new T.Vector3(v.x,v.y,standoff+spec.acrylic+.0008));
    add(group,new T.TubeGeometry(new T.CatmullRomCurve3(line),32,.0018,5,false),edgeLight,'Световой торец');
    for(const i of [2,30]){
      const v=paths[0][i].clone().lerp(paths[1][i],.55);
      const post=add(group,new T.CylinderGeometry(.005,.005,standoff+.006,8),metal,'Дистанционная втулка');
      post.rotation.x=Math.PI/2;post.position.set(v.x,v.y,(standoff+.006)/2);
    }
  }
}
async function texture(url) {
  const image=new Image();image.src=url;await image.decode();
  const t=new T.Texture(image);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.needsUpdate=true;return t;
}
function addLightWash(exhibit, x, y, z, reach, length, ceiling){
  const c=document.createElement('canvas');c.width=160;c.height=32;
  const ctx=c.getContext('2d'),grad=ctx.createLinearGradient(0,0,c.width,0);
  for(const [at,alpha] of [[0,.86],[.035,.65],[.18,.29],[.52,.09],[1,0]])grad.addColorStop(at,'rgba(255,195,119,'+alpha+')');
  ctx.fillStyle=grad;ctx.fillRect(0,0,c.width,c.height);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:ceiling ? .81 : .27,side:T.DoubleSide,toneMapped:false});
  const pool=add(exhibit,new T.PlaneGeometry(reach,length),material,ceiling?'Свет на потолке':'Свет на ламинате');
  pool.position.set(x+reach/2,y,z);pool.rotation.x=-Math.PI/2;
}
export async function buildPanels(software) {
  const exhibit=new T.Group();exhibit.name='Падарожжа па Беларусі';
  for(const [i,p] of panels.entries()){
    const group=new T.Group();group.name=p.id;group.position.fromArray(p.origin);group.rotation.y=Math.PI/2;exhibit.add(group);
    const full=await texture([left,right][i]);
    const print=new T.MeshBasicMaterial({map:full,toneMapped:false});
    const substrate=software?print:new T.MeshBasicMaterial({map:await texture([leftBack,rightBack][i]),toneMapped:false});
    const backing=add(group,new T.PlaneGeometry(p.width,p.height),substrate,'Печатная панорама');
    backing.position.set(p.width/2,p.height/2,.001);
    if(software)continue;
    addLightWash(exhibit,p.origin[0],.002,p.origin[2]-p.width/2,.92,p.width,false);
    for(const [j,shape] of traces[p.id].relief.entries()){
      mappedFace(group,shape.map(([u,v])=>new T.Vector2(u*p.width,v*p.height)),print,p,.010,'Накладка '+(j+1));
    }
    const film=print.clone();film.transparent=true;film.opacity=.88;film.depthWrite=false;
    for(const [index,rail] of traces[p.id].tracks.entries()){
      addRibbon(group,rail,p,film,spec.standoff+[0,.009,-.009][index]);
    }
  }
  if(!software){
    addLightWash(exhibit,3.235,2.250,6.91,1.02,13.1,true);
    const profile=add(exhibit,new T.BoxGeometry(.014,.011,13.1),edgeLight,'Скрытый профиль тёплого света');
    profile.position.set(3.242,2.241,6.91);
  }
  return exhibit;
}
