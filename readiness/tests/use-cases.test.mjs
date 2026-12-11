import test from 'node:test';
import assert from 'node:assert/strict';
import {renderUseCases} from '../app/use-cases.mjs';

test('Use-case Lab routes to working tools and separates research-only ideas',()=>{
  const ids=['revision','payout','purchase','period','rejection'];
  const options=ids.map(id=>({
    dataset:{case:id},attributes:{},
    addEventListener(name,fn){this[name]=fn;},
    setAttribute(k,v){this.attributes[k]=v;}
  }));
  const panel={innerHTML:''};
  const root={innerHTML:'',querySelector:()=>panel,querySelectorAll:()=>options};
  renderUseCases(root);
  assert.match(root.innerHTML,/href="#replay"/);
  for(const [id,href] of [['payout','#payouts'],['purchase','#compare'],['period','#rollover']]){
    options.find(x=>x.dataset.case===id).click();
    assert.match(panel.innerHTML,new RegExp('href="'+href+'"'));
    assert.equal(options.filter(b=>b.attributes['aria-pressed']==='true').length,1);
  }
  options.at(-1).click();
  assert.match(panel.innerHTML,/RESEARCH ONLY/);
  assert.doesNotMatch(panel.innerHTML,/class="btn primary"/);
});
