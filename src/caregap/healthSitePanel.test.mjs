import test from 'node:test';
import assert from 'node:assert/strict';
import { showHealthSitePanel, hideHealthSitePanel } from './healthSitePanel.js';
function node(tag) {
  return {tag,children:[],style:{},events:{},hidden:false,setAttribute(){},
    addEventListener(name,fn){this.events[name]=fn;},append(...children){this.children.push(...children);},
    get firstChild(){return this.children[0];},removeChild(child){this.children.splice(this.children.indexOf(child),1);}};
}
test('closed site panel stays closed during async refresh; new selection reopens, and other layers cannot hide it',()=>{
  const documentRef={body:node('body'),createElement:node};
  const selected={siteKey:'overture:123',ownerId:'local-overture-healthcare',title:'Clinic',details:['Source record'],documentRef};
  assert.equal(showHealthSitePanel(selected),true);
  const panel=documentRef.body.children[0];
  panel.children[0].children[1].events.click();
  assert.equal(panel.hidden,true);assert.equal(panel.style.display,'none');
  assert.equal(showHealthSitePanel({...selected,details:['Google response arrived']}),false);
  assert.equal(panel.hidden,true);
  assert.equal(showHealthSitePanel({...selected,reopen:true}),true);
  assert.equal(panel.hidden,false);assert.equal(panel.style.display,'flex');
  assert.equal(hideHealthSitePanel('local-hospitals'),false);
  assert.equal(panel.hidden,false);
  assert.equal(hideHealthSitePanel('local-overture-healthcare'),true);
  assert.equal(panel.hidden,true);
  assert.equal(showHealthSitePanel({...selected,siteKey:'overture:456'}),true);
  hideHealthSitePanel();
});
