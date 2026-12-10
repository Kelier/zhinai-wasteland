import {ENEMY_HEALTH,isGuardian,type EnemyKind,type Grade} from '../rules';

const CONTRACT_VITALITY:Record<Grade,number>={assist:.88,normal:1,pressure:1.20};
export const CONTACT_GRACE=.9;

/** 用地表战区和契约定耐久，同一种敌人在读档、支路和守卫战中共用数值。 */
export function surfaceHealth(kind:EnemyKind,stage:number,grade:Grade):number{
 return Math.round(ENEMY_HEALTH[kind]*(1+.065*stage)*CONTRACT_VITALITY[grade]);
}

/** 同一次闪避叠出的直接伤害共享目标预算，反击与后续武器攻击独立结算。 */
export function dashImpact(amount:number,maximum:number,spent:number):number{
 return Math.min(amount,Math.max(0,Math.floor(maximum*.42)-spent));
}

/** 体撞按敌人体量计伤，撞击的三分之一穿过护盾。 */
export function contactForce(kind:EnemyKind):number{
 if(isGuardian(kind))return kind==='boss'?27:22;
 return kind==='heavy'?18:kind==='drone'?9:12;
}

/** 先结算穿盾部分，再用护盾吸收剩余冲击。 */
export function absorbImpact(amount:number,shield:number,bodyContact:boolean):{shieldLoss:number;healthLoss:number}{
 const shieldLoss=Math.min(shield,amount*(bodyContact?2/3:1));
 return {shieldLoss,healthLoss:amount-shieldLoss};
}
