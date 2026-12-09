import type { ReactNode } from 'react';
import { PostalPrint } from './print';
import type { PostalItem } from './models';

/** 贴在实物插图上的邮政图记；信息由同页的标题、说明和按钮承载。 */
export function StationInset({item,caption,signal}:{item:PostalItem;caption:string;signal?:number}){
  return <figure className={'station-inset inset-'+item}>
    <div className="station-object"><PostalPrint item={item}/></div><figcaption>{caption}</figcaption>
    {signal!==undefined&&<div className="tuning-dial" aria-hidden="true"><i style={{left:signal*100+'%'}}/></div>}
  </figure>;
}

/** 手册和回执将实物图版同实际可操作内容并排装订。 */
export function StationSpread({item,caption,signal,children}:{item:PostalItem;caption:string;signal?:number;children:ReactNode}){
  return <div className={'station-spread spread-'+item}><StationInset item={item} caption={caption} signal={signal}/><div className="station-copy">{children}</div></div>;
}
