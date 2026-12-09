import {expect,test} from '@jest/globals';
import {createCourier,animateCourier} from '../courier';
import {dressCourier,OUTFITS,validOutfit} from './wardrobe';
import {ARSENAL,STARTING_LOADOUT,getGun} from './arsenal';
import {weaponDesign} from './weaponDesign';

test('四套预制共享奶蛙骨架，染色独立，换回原装可逐点复原',()=>{
 const frog=createCourier(),other=createCourier(),gun=getGun(STARTING_LOADOUT,0);
 const attr=frog.skin.mesh.geometry.getAttribute('color'),orig=Array.from(attr.array),heads=frog.head.children.length;
 const sleeve=frog.arms[0].upper.material,garments=new Set<string>();
 for(const look of OUTFITS.slice(1)){
  dressCourier(frog,look.id);animateCourier(frog,1.5,{recoil:1.4},gun);
  expect(frog.head.children).toHaveLength(heads+1);
  expect(frog.arms[0].upper.material).not.toBe(sleeve);expect(frog.tool.spec.id).toBe(gun.id);
  garments.add(attr.array.filter((_,i)=>i%173===0).join(','));
 }
 expect(garments.size).toBe(4);expect(Array.from(other.skin.mesh.geometry.getAttribute('color').array)).toEqual(orig);
 dressCourier(frog,'field');expect(frog.head.children).toHaveLength(heads);
 expect(Array.from(attr.array)).toEqual(orig);expect(frog.arms[0].upper.material).toBe(sleeve);
 expect(validOutfit('unknown')).toBe('field');
});
test('三十个装备槽各自有可辨识的轮廓标签',()=>{
 expect(new Set(ARSENAL.map(item=>weaponDesign(item.id).form)).size).toBe(30);
});
