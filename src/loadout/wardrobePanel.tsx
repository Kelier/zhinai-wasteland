import {ConsolePanel} from '../island/console';
import {FittingRoom} from './fittingRoom';
import {OUTFITS} from './wardrobe';

/** 头像、标题和暂停菜单都直接打开已有的套装名录。 */
export function WardrobePanel({close}:{close:()=>void}){
  return <ConsolePanel title="套装库" channel={'B-07 / '+OUTFITS.length+' 套可穿戴'} wide variant="archive" onClose={close}>
    <div className="armament-rack"><FittingRoom/></div>
  </ConsolePanel>;
}
