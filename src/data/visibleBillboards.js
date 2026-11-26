import * as Cesium from 'cesium';

const KEYS=['position','image','id','width','height','color','scaleByDistance','disableDepthTestDistance'];
class LogicalBillboard {
  constructor(owner,options){
    this.owner=owner;this.slot=null;
    this.values={position:Cesium.Cartesian3.ZERO,color:Cesium.Color.WHITE,disableDepthTestDistance:0,...options,show:false};
    this.show=options.show!==false;
  }
  get show(){return this.values.show;}
  set show(value){value=Boolean(value);if(value===this.values.show)return;this.values.show=value;if(!this.owner)return;if(value)this.owner.acquire(this);else this.owner.release(this);}
}
for(const key of KEYS)Object.defineProperty(LogicalBillboard.prototype,key,{
  get(){return this.values[key];},
  set(value){if(this.values[key]===value)return;this.values[key]=value;if(this.slot)this.slot[key]=value;},
});

/** Source indices stay stable; only visible records occupy reusable GPU slots. */
export class VisibleBillboardCollection extends Cesium.BillboardCollection {
  constructor(options){super(options);this._logical=[];this._freeSlots=[];this._visibleCount=0;}
  get length(){return this._logical?.length||0;}
  get renderSlotCount(){return this._billboards.length;}
  get visibleCount(){return this._visibleCount;}
  add(options={}){const record=new LogicalBillboard(this,options);this._logical.push(record);return record;}
  get(index){return this._logical[index];}
  acquire(record){
    if(record.slot)return;
    const slot=this._freeSlots.pop()||super.add({show:false});
    for(const key of KEYS)slot[key]=record.values[key];
    slot.show=true;record.slot=slot;this._visibleCount++;
  }
  release(record){
    if(!record.slot)return;
    record.slot.show=false;this._freeSlots.push(record.slot);record.slot=null;this._visibleCount--;
  }
  removeAll(){
    for(const record of this._logical||[]){record.owner=null;record.slot=null;record.values.show=false;}
    super.removeAll();this._logical=[];this._freeSlots=[];this._visibleCount=0;
  }
}

export function useVisibleBillboards(){
  try {
    if(globalThis.window?.localStorage?.getItem('gev.visibleBillboards')==='off')return false;
  } catch { /* Storage can be unavailable in embedded/private contexts. */ }
  return new URLSearchParams(globalThis.window?.location?.search||'').get('qaVirtualBillboards')!=='0';
}
