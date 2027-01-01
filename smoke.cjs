const vm=require('vm'),fs=require('fs'),assert=require('assert').strict;
const asset=name=>fs.readFileSync(__dirname+'/src/main/assets/'+name,'utf8');
class Element {
 constructor(){this.children=[];this.classList={toggle(){}};this.isConnected=true;}
 set textContent(s){this.children=[];this.content=s;}
 get textContent(){return this.content;}
 append(...children){this.children.push(...children);}
 add(e){this.children.push(e);}
 getBoundingClientRect(){return {bottom:230};}
 click(){if(this.onclick)return this.onclick({});}
 focus(){}blur(){}
}
const els=Object.fromEntries([...asset('index.html').matchAll(/id="(.*?)"/g)].map(m=>[m[1],new Element()]));
assert.match(asset('index.html'), /id="road"[^\n]*id="start" disabled/);
assert.equal((asset('index.html').match(/id="start"/g)||[]).length,1);
els.start.disabled=true;
const document={getElementById(id){assert(els[id],id);return els[id];},createElement:()=>new Element(),body:new Element(),querySelector:()=>new Element(),querySelectorAll:()=>[{value:'de'}],createTextNode:s=>s};
const layer={addTo(){return this},setView(){return this},remove(){},on(){},getSize:()=>({y:660}),bringToFront(){},fitBounds(){},getBounds(){},setStyle(){},stop(){return this},panTo(p){this.center=p},getCenter:()=>({lat:52,lon:13}),setLatLng(){},clearLayers(){}};
const L={map:()=>layer,control:{attribution:()=>layer},tileLayer:()=>layer,layerGroup:()=>layer,marker:()=>layer,polyline:()=>layer,divIcon:()=>({}),latLng:(a,b)=>({lat:a[0]||a,lng:a[1]||b,distanceTo:()=>100})};
const fixture={distance:1112,duration:90,geometry:{coordinates:[[13,52],[13,52.01]]},legs:[{steps:[{distance:1112,maneuver:{type:'depart'}},{distance:0,maneuver:{type:'arrive'}}]}]};
const context=vm.createContext({window:{},Option:class{},localStorage:{getItem(){},setItem(){}},assert,fixture,console,URLSearchParams,fetch:async()=>({ok:true,json:async()=>({routes:[fixture]})}),setTimeout(){},clearTimeout(){},setInterval(){},matchMedia:()=>({matches:false}),document,L});
for(const f of ['logic.js','drive.js','routing.js','plus.js'])vm.runInContext(asset(f),context,{filename:f});
vm.runInContext(`(async()=>{
 menu();settingsPage();money();favorites();displayPage();logs();assistantPage();offlinePage();eventsPage();closeMore();
 assert.equal(modelFor('рассчитай'), 'DeepSeek');
 assert.equal(modelFor('переведи текст'), 'Claude');
 assert.equal(estimate(100000),'7.0 л · 12.25 €');
 assert.equal(handleCommand('погода по пути'),true);
 assert.equal(handleCommand('обычный адрес'),false);
 here=[52,13];snapshot=[55,5,0];goal=[52.01,13];goalName='Berlin';
 follow=false;$('recenter').click();assert(follow);assert.equal(map.center,here);
 const launch=$('start');
 assert(launch.disabled);
 const planning=build();assert(launch.disabled);
 await planning;assert.equal(options.length,1);assert(!launch.disabled);
 launch.click();assert(route&&session);assert(launch.disabled);
 const running=session;launch.click();assert.equal(session,running);
 assert.equal(launch,$('start'));assert($('variants').hidden);
 laneHint({intersections:[{lanes:[{indications:['left'],valid:true}]}],m:{modifier:'left'}},100);
 assert.equal($('lanes').children.length,1);
 recordFix();session.last.t-=2000;recordFix();assert.equal(session.meters,100);
 outside=4;offRoute();assert(active);await Promise.resolve();await Promise.resolve();await Promise.resolve();await Promise.resolve();await Promise.resolve();await Promise.resolve();
 assert(lastRetry>0);
 const routes=tomRoutes({routes:[{legs:[{points:[{latitude:52,longitude:13}]}],summary:{lengthInMeters:200,travelTimeInSeconds:20,trafficDelayInSeconds:5},guidance:{instructions:[{routeOffsetInMeters:0},{routeOffsetInMeters:200}]}}]});
 assert.equal(routes[0].delay,5);assert.equal(routes[0].legs[0].steps[0].distance,200);
 finishLog();assert.equal(historyLog.length,1);clear();assert(launch.disabled);
 here=null;$('recenter').click();assert(waitingForCar);last=Date.now();fix(52.01,13,35,5,0);
 assert(!waitingForCar);assert.equal(map.center,here);
 console.log('Drive dashboard and trip smoke tests passed');
})()`,context).catch(e=>{console.error(e);process.exitCode=1;});
