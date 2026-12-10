import {passageWidth} from './blueprints';
import {fitout,wellParts,WALL_TILES} from './fitout';
import {outerWall} from './architecture';
import {makeDeck,seedFromString,THEMES,VECTORS,ROOM_SIZE,type DeckLayout} from './layout';

export const SCAN_SEED='井下测绘-2707';
export type ScanBox=readonly [number,number,number,number,number,number,number,number];
export interface ScanCamera {yaw:number;pitch:number;gap:number;zoom:number;detail:boolean;index:number}
export const SCAN_DEFAULT:ScanCamera={yaw:.70,pitch:.34,gap:.82,zoom:1,detail:false,index:17};
export const SCAN_FLOORS=THEMES.map((_,i)=>makeDeck(seedFromString(SCAN_SEED),i));
export const SCAN_ROLES={start:'升降口',supply:'补给间',arena:'终端巨像',key:'闸控站',path:'作业舱'};
/** 将地板、门、机器及其实际米制位置缩为图台的一格。 */
export function scanBoxes(deck:DeckLayout,detail:boolean):ScanBox[]{
  const boxes:ScanBox[]=[],level=deck.index,theme=deck.theme;
  /** 扫描体记录 XYZ、长宽高、反射色与发光强度。 */
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,glow=0):void{
    boxes.push([x,y,z,w,h,d,color,glow]);
  }
  for(const r of deck.rooms){
    const {x,z}=r;
    box(x,-.127,z,.992,.205,.992,0x2d4954);
    box(x,-.031,z,.975,.060,.975,theme.floor);
    if(detail){
      for(const p of fitout(level,r.kind,r.props%3))
        box(x+p.at[0]/ROOM_SIZE,p.at[1]/ROOM_SIZE,z+p.at[2]/ROOM_SIZE,p.size[0]/ROOM_SIZE,p.size[1]/ROOM_SIZE,p.size[2]/ROOM_SIZE,p.hue,p.tile===-2?1:0);
    }else{
      for(const p of fitout(level,r.kind,r.props%3)){
        if(p.at[1]<.36||Math.max(...p.size)<.75)continue;
        box(x+p.at[0]/ROOM_SIZE,p.at[1]/ROOM_SIZE,z+p.at[2]/ROOM_SIZE,p.size[0]/ROOM_SIZE,p.size[1]/ROOM_SIZE,p.size[2]/ROOM_SIZE,p.hue);
      }
    }
    for(const [dir,[dx,dz]] of VECTORS.entries()){
      const next=r.exits.get(dir as 0|1|2|3);
      if(next!==undefined&&next<r.id)continue;
      const wx=x+dx*.50,wz=z+dz*.50,well=deck.well?.[0]===x+dx&&deck.well[1]===z+dz;
      if(detail&&next===undefined&&!well){
        for(const p of outerWall(level,r.meterHeight,WALL_TILES[level])){
          const [u,y,o]=p.at,[w,h,d]=p.size;
          box(wx+(dz*u+dx*o)/ROOM_SIZE,y/ROOM_SIZE,wz+(dx*u+dz*o)/ROOM_SIZE,(dx?d:w)/ROOM_SIZE,h/ROOM_SIZE,(dx?w:d)/ROOM_SIZE,p.hue,p.tile===-2?.8:0);
        }
      }else{
        const open=next!==undefined,width=open?passageWidth(level,dir,r.kind==='arena'||next===deck.boss)/ROOM_SIZE:0;
        const length=open?(1-width)/2:1,wallHeight=well?.07:detail?.14:.077;
        for(const offset of open?[-(length+width)/2,(length+width)/2]:[0]){
          box(wx+dz*offset,wallHeight/2,wz+dx*offset,dx?.032:length,wallHeight,dx?length:.032,theme.wall);
          box(wx+dz*offset,wallHeight+.003,wz+dx*offset,dx?.042:length,.009,dx?length:.042,theme.light,.20);
        }
        if(open&&detail){
          for(const edge of [-width/2,width/2])box(wx+dz*edge,.088,wz+dx*edge,.035,.176,.035,theme.wall);
          box(wx,.186,wz,dx?.043:width,.023,dx?width:.043,theme.light,.16);
        }
      }
    }
    if(r.kind!=='path'){
      const signal=r.kind==='arena'?0xff8359:r.kind==='start'?0xffdd82:r.kind==='key'?0x76efcf:0xb8cda7;
      box(x,.047,z,.18,.08,.18,signal,.9);
    }
  }
  if(deck.well)for(const p of wellParts(level))
    box(deck.well[0]+p.at[0]/ROOM_SIZE,p.at[1]/ROOM_SIZE,deck.well[1]+p.at[2]/ROOM_SIZE,p.size[0]/ROOM_SIZE,p.size[1]/ROOM_SIZE,p.size[2]/ROOM_SIZE,p.hue);
  return boxes;
}

export interface ScanProjection {project:(x:number,y:number,z:number)=>{x:number;y:number;depth:number};scale:number;midX:number;midY:number}
/** 由真实房间包围盒取景；标记、鼠标拾取和顶点着色器共用同一组正交参数。 */
export function scanProjection(view:ScanCamera,width:number,height:number):ScanProjection{
  const co=Math.cos(view.yaw),si=Math.sin(view.yaw),cp=Math.cos(view.pitch),sp=Math.sin(view.pitch);
  let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity;
  const floors=view.detail?[SCAN_FLOORS[view.index]]:SCAN_FLOORS;
  for(const floor of floors){
    const base=view.detail?0:(8.5-floor.index)*view.gap;
    for(const r of floor.rooms)for(const dx of [-.52,.52])for(const dz of [-.52,.52]){
      const x=r.x+dx,z=r.z+dz,u=x*co-z*si,v=base*cp-(x*si+z*co)*sp;
      loX=Math.min(loX,u);hiX=Math.max(hiX,u);loY=Math.min(loY,v-.24);hiY=Math.max(hiY,v+.34);
    }
  }
  const midX=(loX+hiX)/2,midY=(loY+hiY)/2,scale=Math.min((width-52)/(hiX-loX),(height-50)/(hiY-loY))*view.zoom;
  return {midX,midY,scale,project(x,y,z){
    const u=x*co-z*si,v=y*cp-(x*si+z*co)*sp;
    return {x:width/2+(u-midX)*scale,y:height/2-(v-midY)*scale,depth:(x*si+z*co)*cp+y*sp};
  }};
}

/** 在每一层真实的水平面上反投影，重叠处按深度选择最靠近观察者的房间。 */
export function pickScanFloor(view:ScanCamera,width:number,height:number,px:number,py:number):number|null{
  const projection=scanProjection(view,width,height);
  const u=(px-width/2)/projection.scale+projection.midX,v=(height/2-py)/projection.scale+projection.midY;
  const co=Math.cos(view.yaw),si=Math.sin(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch);
  let front=-Infinity,result:number|null=null;
  for(const floor of SCAN_FLOORS){
    const y=(8.5-floor.index)*view.gap,d=(y*cp-v)/sp;
    const x=u*co+d*si,z=-u*si+d*co,depth=d*cp+y*sp;
    if(depth>front&&floor.rooms.some(r=>Math.abs(x-r.x)<=.52&&Math.abs(z-r.z)<=.52)){front=depth;result=floor.index;}
  }
  return result;
}

/** 供测绘索引和读屏控件显示完整的楼层名称。 */
export function scanLabel(i:number):string{return 'B'+String(i+1).padStart(2,'0')+' '+SCAN_FLOORS[i].theme.title;}
