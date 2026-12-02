import * as T from 'three';
import {panels,polesieWall,construction as spec} from './panel-layout.js';
import traces from '../assets/belarus/reference/traces.json';
import left from '../assets/belarus/reference/left.webp';
import right from '../assets/belarus/reference/right.webp';
import leftBack from '../assets/belarus/reference/left-back.webp';
import rightBack from '../assets/belarus/reference/right-back.webp';
import comparison from '../assets/belarus/reference/comparison.webp';
import lakeStudy from '../assets/polesie/study.webp';
import lakeArt from '../assets/polesie/panorama.webp';
import lakeWall from '../assets/polesie/wall.webp';
import lakeProfiles from '../assets/polesie/profiles.json';
import brest from '../assets/belarus/symbols/brest.png';
import vitebsk from '../assets/belarus/symbols/vitebsk.png';
import gomel from '../assets/belarus/symbols/gomel.png';
import grodno from '../assets/belarus/symbols/grodno.png';
import minskRegion from '../assets/belarus/symbols/minsk_region.png';
import mogilev from '../assets/belarus/symbols/mogilev.png';
import minskCity from '../assets/belarus/symbols/minsk_city.png';
import map from '../assets/belarus/symbols/map.png';

export function setReference(view){
  const storks=view==='aisty';
  const image=document.querySelector('#reference-photo');
  image.src=storks?lakeStudy:comparison;
  image.alt=storks?'Полесье с аистами и подсвеченной акриловой рекой':'Панно с гербами по сторонам двери';
  document.querySelector('#reference-dialog details').hidden=storks;
}
export function installReference(view) {
  setReference(view);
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
function addRibbon(group,rails,p,film,standoff,profile={}) {
  const {depth=spec.acrylic, radius=.0018, edges=[0], sides=pmma, resolution=32}=profile;
  const curves=[0,1].map(side=>new T.CatmullRomCurve3(rails.map(pair=>new T.Vector3(pair[side][0]*p.width,pair[side][1]*p.height,0)),false,'centripetal'));
  const segments=Math.ceil(Math.max(...curves.map(c=>c.getLength()))/spec.moduleLimit);
  for(let n=0;n<segments;n++) {
    const joint=spec.joint/(2*p.width),a=n/segments+(n?joint:0),b=(n+1)/segments-(n<segments-1?joint:0);
    const paths=curves.map(c=>Array.from({length:resolution+1},(_,i)=>c.getPoint(a+(b-a)*i/resolution)));
    const shape=[...paths[0],...paths[1].slice().reverse()].map(v=>new T.Vector2(v.x,v.y));
    const body=add(group,new T.ExtrudeGeometry(new T.Shape(shape),{depth,bevelEnabled:false}),sides,'Секционный акрил');
    body.position.z=standoff;body.renderOrder=1;
    // The film's precise optical pattern is sampled in wall coordinates so every section
    // carries the matching reflection, including where the two lower waves intersect.
    mappedFace(group,shape,film,p,standoff+depth+.0004,'Гравировка и отражение');
    for(const side of edges){
      const line=paths[side].map(v=>new T.Vector3(v.x,v.y,standoff+depth*.75));
      add(group,new T.TubeGeometry(new T.CatmullRomCurve3(line),resolution,radius,6,false),edgeLight,'Световой торец');
    }
    for(const i of [1,resolution-1]){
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
function soffitProfiles(group,p){
  // The five runs follow the measured steps in the GLB over this recess.
  const runs=[[9.25,9.98,2.147],[10.01,10.60,1.755],[10.64,12.59,2.036],
    [12.65,13.10,2.25],[13.17,13.93,1.846]];
  const canvas=document.createElement('canvas');
  canvas.width=128;canvas.height=64;
  const ctx=canvas.getContext('2d');
  const gradient=ctx.createLinearGradient(0,0,0,64);
  gradient.addColorStop(0,'rgba(255,215,146,.92)');
  gradient.addColorStop(.24,'rgba(255,188,100,.46)');
  gradient.addColorStop(1,'rgba(255,180,89,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,64);
  const endFade=ctx.createLinearGradient(0,0,128,0);
  endFade.addColorStop(0,'transparent');endFade.addColorStop(.06,'white');
  endFade.addColorStop(.94,'white');endFade.addColorStop(1,'transparent');
  ctx.globalCompositeOperation='destination-in';ctx.fillStyle=endFade;ctx.fillRect(0,0,128,64);
  const glow=new T.CanvasTexture(canvas);glow.colorSpace=T.SRGBColorSpace;
  const spill=new T.MeshBasicMaterial({map:glow,transparent:true,depthWrite:false,toneMapped:false});
  for(const [start,end,underside] of runs){
    const u=(start+end)/2-p.origin[2],v=underside-p.origin[1],length=end-start;
    const channel=add(group,new T.BoxGeometry(length,.010,.030),metal,'Профиль под выступом');
    channel.position.set(u,v-.005,.048);
    const diffuse=add(group,new T.BoxGeometry(length-.008,.005,.014),edgeLight,'Матовый рассеиватель');
    diffuse.position.set(u,v-.012,.048);
    const wash=add(group,new T.PlaneGeometry(length,.21),spill,'Свет на стене под профилем');
    wash.position.set(u,v-.108,.003);
  }
}
async function addPolesie(exhibit,software){
  const p=polesieWall;
  const group=new T.Group();
  group.name='Полесье — аисты и Припять';
  group.position.fromArray(p.origin);
  group.rotation.y=-Math.PI/2;
  exhibit.add(group);
  const print=new T.MeshBasicMaterial({map:await texture(lakeArt),toneMapped:false});
  const base=new T.MeshBasicMaterial({map:await texture(lakeWall),toneMapped:false});
  const panorama=add(group,new T.PlaneGeometry(p.width,p.height),base,'Панорама Полесья');
  panorama.position.set(p.width/2,p.height/2,.001);
  soffitProfiles(group,p);
  const porcelain=new T.MeshStandardMaterial({color:0xe9dcc9,roughness:.48});
  for(const [index,bird] of lakeProfiles.birds.entries()){
    const points=bird.map(([u,v])=>new T.Vector2(u*p.width,v*p.height));
    const offset=.013+index*.004, depth=.009;
    const body=add(group,new T.ExtrudeGeometry(new T.Shape(points),{depth,bevelEnabled:false}),porcelain,'Аист '+(index+1));
    body.position.z=offset;
    mappedFace(group,points,print,p,offset+depth+.0004,'Оперение');
  }
  const film=print.clone();
  film.transparent=true;film.opacity=.78;film.depthWrite=false;
  const glass=pmma.clone();
  glass.opacity=.53;
  // A 14 mm solid sheet stands on sleeves, with a round luminous diffuser on both edges.
  addRibbon(group,lakeProfiles.river,p,film,.033,{depth:.014,radius:.0037,edges:[0,1],sides:glass,resolution:software?12:32});
}
export async function buildPanels(software) {
  const exhibit=new T.Group();exhibit.name='Падарожжа па Беларусі';
  for(const [i,p] of panels.entries()){
    const group=new T.Group();group.name=p.id;group.position.fromArray(p.origin);group.rotation.y=Math.PI/2;exhibit.add(group);
    const full=await texture([left,right][i]);
    const print=new T.MeshBasicMaterial({map:full,toneMapped:false});
    const substrate=new T.MeshBasicMaterial({map:await texture([leftBack,rightBack][i]),toneMapped:false});
    const backing=add(group,new T.PlaneGeometry(p.width,p.height),substrate,'Печатная панорама');
    backing.position.set(p.width/2,p.height/2,.001);
    if(!software)addLightWash(exhibit,p.origin[0],.002,p.origin[2]-p.width/2,.92,p.width,false);
    for(const [j,shape] of traces[p.id].relief.entries()){
      mappedFace(group,shape.map(([u,v])=>new T.Vector2(u*p.width,v*p.height)),print,p,.010,'Накладка '+(j+1));
    }
    const film=print.clone();film.transparent=true;film.opacity=.88;film.depthWrite=false;
    for(const [index,rail] of traces[p.id].tracks.entries()){
      addRibbon(group,rail,p,film,spec.standoff+[0,.009,-.009][index],{resolution:software?12:32});
    }
  }
  if(!software){
    addLightWash(exhibit,3.235,2.250,6.91,1.02,13.1,true);
    const profile=add(exhibit,new T.BoxGeometry(.014,.011,13.1),edgeLight,'Скрытый профиль тёплого света');
    profile.position.set(3.242,2.241,6.91);
  }
  await addPolesie(exhibit,software);
  return exhibit;
}
