'use strict';
const $=id=>document.getElementById(id);
const map=L.map('map',{zoomControl:false,attributionControl:false}).setView([51.1,10.4],6);
L.control.attribution({prefix:false,position:'bottomleft'}).addTo(map);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
const set=(id,v)=>$(id).textContent=v, statusLine=v=>set('status',v);
let here=null,me,goal,flag,line,route,follow=true,roads=[],area,loading=false,last=0,stamp=0,seq=0,active=false,snapshot;
const countries={de:'Германия',at:'Австрия',al:'Албания',ad:'Андорра',be:'Бельгия',bg:'Болгария',ba:'Босния и Герцеговина',gb:'Великобритания',hu:'Венгрия',gr:'Греция',dk:'Дания',ie:'Ирландия',is:'Исландия',es:'Испания',it:'Италия',cy:'Кипр',lv:'Латвия',lt:'Литва',li:'Лихтенштейн',lu:'Люксембург',mt:'Мальта',md:'Молдова',mc:'Монако',nl:'Нидерланды',no:'Норвегия',pl:'Польша',pt:'Португалия',ro:'Румыния',sm:'Сан-Марино',mk:'Северная Македония',rs:'Сербия',sk:'Словакия',si:'Словения',ua:'Украина',fi:'Финляндия',fr:'Франция',hr:'Хорватия',me:'Черногория',cz:'Чехия',ch:'Швейцария',se:'Швеция',ee:'Эстония'};
let enabled=(localStorage.getItem('regions')||'de').split(',');
for(const [id,title] of Object.entries(countries)){
 const row=document.createElement('label'), box=document.createElement('input');
 box.type='checkbox';box.value=id;box.checked=enabled.includes(id)||id==='de';box.disabled=id==='de';
 row.append(box,document.createTextNode(title));$('countries').append(row);
}
function selectRegions(){
 enabled=Array.from(document.querySelectorAll('#countries input:checked'),e=>e.value);
 localStorage.setItem('regions',enabled.join(','));
 set('country','DE ＋'+(enabled.length>1?enabled.length-1:''));$('sheet').hidden=true;
}
selectRegions();
$('country').onclick=()=>$('sheet').hidden=false;
$('done').onclick=selectRegions;
$('zoom').onclick=()=>map.zoomIn();$('minus').onclick=()=>map.zoomOut();
map.on('dragstart',()=>{follow=false;waitingForCar=false;});
let waitingForCar=false;
$('recenter').onclick=()=>{
 follow=true;
 if(here){
  waitingForCar=false;
  map.stop().panTo(here,{animate:false});
 }else{
  waitingForCar=true;
  note('Ищу машину · нужен точный сигнал GPS');
  callNative('gps');
 }
};
$('locate').onclick=()=>{follow=true;if(here)map.setView(here,16);else fetch('gps',{cache:'no-store'});};
async function api(type,args){
 const res=await fetch('api?'+new URLSearchParams({type,...args}),{cache:'no-store'});
 if(!res.ok)throw Error('network');
 return res.json();
}
function marker(p,cls){return L.marker(p,{icon:L.divIcon({className:cls,iconSize:[20,20]})}).addTo(map);}
let goalName='',origin=null,sourcePin,editing=false,options=[],picked=0,paint=[],talk=false,said='',warnAt=0,voiceBusy=false;
const callNative=(path)=>fetch(path,{cache:'no-store'}).catch(()=>{});
function message(text){$('results').hidden=false;set('results',text);}
function say(msg){if(talk)callNative('say?msg='+encodeURIComponent(msg.slice(0,230)));}
function voiceState(on,msg){talk=on;set('voice',on?'Голос вкл.':'Голос выкл.');$('voice').classList.toggle('on',on);said='';if(!on&&msg!=='Голос выключен')message(msg);}
$('voice').onclick=()=>callNative('voice');
$('mic').onclick=()=>{if(!voiceBusy)callNative('mic');};
function updateStart(){
 $('start').disabled=active||!options[picked];
}
$('start').onclick=()=>{if(!$('start').disabled)startTrip();};
function clear(){
 finishLog(); resetEvents();
 seq++;active=false;route=goal=null;said='';options=[];updateStart();
 if(line)line.remove();if(flag)flag.remove();
 paint.forEach(l=>l.remove());paint=[];
 for(const id of ['turn','results','variants'])$(id).hidden=true;
}
$('cancel').onclick=()=>{clear();clearStops();$('query').value='';};
function resetSearch(){
 editing=false;$('query').value='';$('query').placeholder='Куда?';$('results').hidden=true;
}
function source(p,name){
 const keep=goal,oldName=goalName;clear();resetSearch();origin=p;
 if(sourcePin)sourcePin.remove();
 set('from','Откуда · '+name);
 if(p){sourcePin=marker(p,'end');follow=false;map.setView(p,14);}
 else{follow=true;if(here)map.setView(here,16);}
 if(keep)destination(keep,oldName);
}
function action(parent,label,fn){
 const b=document.createElement('button');b.textContent=label;b.onclick=fn;parent.append(b);return b;
}
$('from').onclick=()=>{
 if(editing){resetSearch();return;}
 editing=true;$('query').value='';$('query').placeholder='Откуда?';
 message('Введи адрес или удерживай точку на карте.');
 action($('results'),'Моё местоположение · GPS',()=>source(null,'GPS'));
 $('query').focus();
};
const coords=item=>[+item.lat,+item.lon];
async function lookup(q){return api('search',{countries:enabled.join(','),q});}
$('search').onsubmit=async e=>{
 e.preventDefault();const q=$('query').value.trim();if(!q||voiceBusy)return;
 $('query').blur();$('find').disabled=true;
 const edit=editing;message('Ищу адрес…');
 try{
  const items=await lookup(q);
  message(items.length?'':'Адрес не найден. Проверь страны поиска.');
  for(const item of items)action($('results'),item.display_name,()=>(edit?source:destination)(coords(item),item.display_name.split(',')[0]));
 }catch(e){message('Поиск недоступен. Попробуй позже или удерживай точку на карте.');}
 finally{$('find').disabled=false;}
};
async function spoken(text){
 if(voiceBusy)return;
 if(handleCommand(text))return;
 if(options.length&&/^(самый )?(быстр|коротк)/i.test(text)){
  const fast=/быстр/i.test(text);
  choose(fast?0:options.reduce((j,o,i)=>o.r.distance<options[j].r.distance?i:j,0));return;
 }
 if(options.length&&/^(поехали|начать|старт|пуск)/i.test(text)){startTrip();return;}
 const [a,b]=command(text);
 if(!b)return;
 if(!a){
  if(!editing&&/^(до |в |к )/i.test(text)){clear();source(null,'GPS');}
  $('query').value=b;$('find').click();return;
 }
 voiceBusy=true;message('Ищу: '+a+' → '+b);
 try{
  const from=await lookup(a);
  await new Promise(resolve=>setTimeout(resolve,1300));
  const to=await lookup(b);
  if(!from.length||!to.length){message('Не найден адрес. Попробуй назвать города в начальной форме.');return;}
  message('Проверь точки перед расчётом');
  $('results').append(document.createElement('p'));$('results').lastChild.textContent='А · '+from[0].display_name;
  $('results').append(document.createElement('p'));$('results').lastChild.textContent='Б · '+to[0].display_name;
  action($('results'),'Сравнить маршруты',()=>{clear();source(coords(from[0]),from[0].display_name.split(',')[0]);destination(coords(to[0]),to[0].display_name.split(',')[0]);});
 }catch(e){message('Не удалось найти оба адреса. Повтори поиск.');}
 finally{voiceBusy=false;}
}
map.on('click',()=>$('results').hidden=true);
map.on('contextmenu',e=>(editing?source:destination)([e.latlng.lat,e.latlng.lng],'Точка на карте'));
function destination(p,name){
 clear();resetSearch();goal=p;goalName=name;$('query').value=name;flag=marker(goal,'end');$('turn').hidden=false;
 if(here||origin)build();else{map.setView(p,15);set('next','Нужен GPS');set('trip','Нажми ◎ или укажи точку отправления');}
}
function minutes(d){const m=Math.max(1,Math.round(d/60));return m>=60?Math.floor(m/60)+' ч '+m%60+' мин':m+' мин';}
async function build(auto=false){
 const start=origin||here;
 if(!goal||!start||active)return;
 if(!auto)resetEvents();
 const token=++seq;active=true;set('next','Сравниваю маршруты…');set('trip','Valhalla · без учёта пробок');
 if(!auto){if(line)line.remove();route=null;}options=[];updateStart();paint.forEach(l=>l.remove());paint=[];$('variants').hidden=true;
 try{
  const r=await routesFor(start);
  if(seq!==token)return;
  options=ranked(r.routes);
  if(!options.length)throw Error();
  if(auto&&line)line.remove();
  follow=false;
  const box=$('variants');box.textContent='';box.hidden=false;
  paint=options.map(({r,title},i)=>{
   const path=L.polyline(r.geometry.coordinates.map(c=>[c[1],c[0]]),{weight:6}).addTo(map);
   path.on('click',()=>choose(i));
   action(box,title+' · '+minutes(r.duration)+' · '+distance(r.distance)+' · '+estimate(r.distance)+(r.delay?' · +'+minutes(r.delay):''),()=>choose(i));
   return path;
  });
  if(auto){picked=0;startTrip(true);say('Маршрут обновлён');return;}
  choose(0);
  say('Вариантов: '+options.length+'. Проверьте маршрут перед началом поездки.');
 }catch(e){if(token===seq){options=[];updateStart();set('next','Маршрут недоступен');set('trip',prefs.traffic?'Проверь TomTom или отключи пробки':'Нажми здесь, чтобы повторить');if(auto)note('Нет связи · сохранён прежний путь');}}
 finally{if(token===seq){active=false;updateStart();}}
}
function choose(i){
 picked=i;set('next','Выбери маршрут');set('trip',options[i].r.traffic?'TomTom · с учётом пробок':'Среди найденных · без учёта пробок');
 paint.forEach((l,j)=>{l.setStyle({color:j===i?'#136feb':'#929caa',weight:j===i?6:5});$('variants').children[j].classList.toggle('chosen',i===j);});
 paint[i].bringToFront();
 const h=map.getSize().y;
 map.fitBounds(paint[i].getBounds(),{paddingTopLeft:[24,Math.min(h*.60,$('variants').getBoundingClientRect().bottom+8)],paddingBottomRight:[30,30],maxZoom:16,animate:false});
}
function startTrip(auto=false){
 if(!options.length)return;
 const data=options[picked].r,points=data.geometry.coordinates.map(c=>[c[1],c[0]]);
 let length=0;
 const steps=[];data.legs.forEach((leg,j)=>leg.steps.forEach((s,i)=>{const at=length;length+=s.distance;steps.push({at,name:s.name,m:s.maneuver,intersections:s.intersections||[],stop:s.maneuver.type==='arrive'&&j<data.legs.length-1});}));
 line=paint[picked];paint.forEach(l=>{if(l!==line)l.remove();});paint=[];options=[];updateStart();$('variants').hidden=true;
 route={points,steps,length,at:0,seconds:data.duration};said='';follow=true;beginTrip(data,auto===true);
 if(here){map.setView(here,16);guide();}else{set('next','Ожидание GPS');set('trip','Для навигации нажми ◎');}
}
$('next').onclick=()=>{if(!options.length){if(route&&here){origin=null;if(sourcePin)sourcePin.remove();set('from','Откуда · GPS');}finishLog();build();}};
function distance(m){return m>=1000?(m/1000).toFixed(1)+' км':Math.max(0,Math.round(m/10)*10)+' м';}
function guide(){
 if(!route||!here||(!session&&said==='end'))return;
 const best=progress(here,route.points,route.at);
 if(best.d>45){offRoute();set('next','Вне маршрута');set('trip','Для пересчёта нажми на заголовок');return;}
 outside=0;route.at=best.at;routeAlerts();
 const left=Math.max(0,route.length-best.at);
 if(left<25){set('lanes','');finishLog();if(said!=='end'){say('Вы прибыли');said='end';}set('next','Конец маршрута');set('trip','Проверь место остановки');return;}
 const s=route.steps.find(x=>x.at>best.at+8)||route.steps[route.steps.length-1];
 const dir={'left':'Налево','right':'Направо','slight left':'Левее','slight right':'Правее','sharp left':'Резко налево','sharp right':'Резко направо','straight':'Прямо','uturn':'Разворот'};
 const action=s.stop?'Остановка':s.m.short|| (s.m.type==='arrive'?'Финиш':s.m.type.includes('roundabout')?'Кольцо'+(s.m.exit?' · съезд '+s.m.exit:''):dir[s.m.modifier]||'Далее');
 const gap=s.at-best.at,stage=gap<55?1:gap<350?2:gap<1200?3:0;
 laneHint(s,gap);
 if(talk&&stage&&said!==s.at+'-'+stage){
  said=s.at+'-'+stage;
  say((stage===1?'':('Через '+Math.round(gap/10)*10+' метров. '))+(s.stop?'Промежуточная остановка':s.m.instruction||action));
 }
 set('next',distance(s.at-best.at)+' · '+action);
 set('trip',distance(left)+' · ≈ '+Math.max(1,Math.round(route.seconds*left/Math.max(1,route.length)/60))+' мин · '+(s.name||'по маршруту'));
}
function display(){
 const [speed,acc,heading]=snapshot||[-1,999,-1];
 const m=here&&area&&area.distanceTo(here)<1650&&Date.now()-stamp<300000?matchRoad(here,acc,speed>10?heading:-1,roads):null;
 const lim=m&&m.limit, v=Math.round(speed), over=lim&&v>lim;
 if(over&&talk&&Date.now()-warnAt>45000){warnAt=Date.now();say('Превышение скорости. По карте ограничение '+lim+' километров в час.');}
 set('speed',v<0?'—':v);set('limit',lim||'—');
 if(typeof refreshHud==='function')refreshHud();
 document.querySelector('footer').classList.toggle('warn',!!over);
 set('notice',over?'Выше на '+(v-lim)+' км/ч':lim?'Лимит по карте':'Нет данных');
 set('street',m&&m.name||'Следуй знакам');
}
async function loadRoads(){
 if(!here||loading||Date.now()-last<60000)return;
 if(area&&area.distanceTo(here)<1000&&Date.now()-stamp<240000)return;
 const center=L.latLng(+here[0].toFixed(3),+here[1].toFixed(3));
 last=Date.now();loading=true;
 try{
  const data=await api('roads',{lat:center.lat,lon:center.lng});
  if(!data.elements||data.remark)throw Error('roads');
  roads=data.elements.filter(w=>w.geometry&&w.tags).map(w=>({tags:w.tags,points:w.geometry.map(g=>[g.lat,g.lon])}));
  area=center;stamp=Date.now();display();
 }catch(e){if(here)statusLine('Лимиты временно недоступны');}
 finally{loading=false;}
}
let stale;
function gpsStatus(msg){
 clearTimeout(stale);here=null;snapshot=null;
 if(me){me.remove();me=null;}
 display();statusLine(msg);
 if(route){set('next','Ожидание GPS');set('trip','Навигация на паузе');}
}
function fix(lat,lon,speed,acc,heading){
 clearTimeout(stale);
 if(acc>35){gpsStatus('Слабый сигнал GPS');return;}
 stale=setTimeout(()=>gpsStatus('Нет свежих данных GPS'),6000);
 here=[lat,lon];snapshot=[speed,acc,heading];
 if(!me){me=marker(here,'dot');if(follow&&!waitingForCar)map.setView(here,16);}
 else me.setLatLng(here);
 if(waitingForCar){waitingForCar=false;follow=true;$('alert').hidden=true;}
 if(follow)map.panTo(here,{animate:false});
 statusLine('GPS ±'+Math.ceil(acc)+' м  ·  '+(loading?'Загрузка лимитов…':'Приоритет у дорожных знаков'));
 recordFix();display();loadRoads();
 if(goal&&!route&&!active&&$('next').textContent==='Нужен GPS')build();
 guide();refreshHud();
}


const groups={
 'АЗС':['fuel'],'Зарядки':['charging_station'],'Парковки':['parking'],'Бесплатные парковки':['free'],'Зоны отдыха':['rest_area','services'],'Туалеты':['toilets'],'Питьевая вода':['drinking_water'],
 'Кафе и рестораны':['restaurant','fast_food','cafe'],'Магазины':['supermarket','convenience'],'Отели и кемпинги':['hotel','motel','camp_site'],
 'Аптеки':['pharmacy'],'Больницы и клиники':['hospital','clinic'],'Полиция':['police'],'Банкоматы и банки':['atm','bank'],
 'Автосервис и шиномонтаж':['car_repair','tyres'],'Автомойки':['car_wash'],'Вокзалы и аэропорты':['bus_station','station','aerodrome'],
 'Достопримечательности':['attraction','viewpoint','museum']
};
const pins=L.layerGroup().addTo(map);
let poiData=[],poiCenter,poiTime=0;
for(const name of Object.keys(groups))$('category').add(new Option(name,name));
function drawPlaces(){
 const name=$('category').value,center=poiCenter||map.getCenter(),box=$('places');
 pins.clearLayers();box.textContent='';
 const list=poiData.filter(o=>groups[name].some(k=>o.types.includes(k)))
 .map(o=>({...o,d:center.distanceTo(o.point)})).filter(o=>o.d<=3000).sort((a,b)=>a.d-b.d).slice(0,20);
 if(!list.length)box.textContent='В этой категории поблизости ничего не найдено.';
 list.forEach((o,i)=>{
  const title=o.title||name,select=()=>{ $('poi').hidden=true;pins.clearLayers();if(goal)addStop(o.point,title);else destination(o.point,title); };
  action(box,(i+1)+'. '+title+' · '+distance(o.d),select);
  const el=document.createElement('div');action(el,title+(goal?' · Добавить остановку':' · Сюда'),select);
  L.marker(o.point,{icon:L.divIcon({className:'pin',html:String(i+1),iconSize:[28,28]})}).addTo(pins).bindPopup(el);
 });
}
$('dismiss').onclick=()=>$('poi').hidden=true;
$('category').onchange=drawPlaces;
$('near').onclick=async()=>{
 const center=poiTarget||map.getCenter();poiTarget=null;$('poi').hidden=false;
 if(poiCenter&&center.distanceTo(poiCenter)<150&&Date.now()-poiTime<300000){drawPlaces();return;}
 $('category').disabled=true;set('places','Ищу места…');pins.clearLayers();poiData=[];poiCenter=null;
 try{
  const result=await api('poi',{lat:center.lat.toFixed(4),lon:center.lng.toFixed(4)});
  if(result.remark||!result.elements)throw Error();
  poiData=result.elements.map(o=>{const p=o.center||o,t=o.tags||{};
   return {point:[p.lat,p.lon],types:[t.amenity,t.tourism,t.highway,t.shop,t.railway,t.aeroway,t.amenity==='parking'&&t.fee==='no'&&!['private','no','customers'].includes(t.access)?'free':''],title:t.name||t.brand||t.operator};
  }).filter(o=>o.point.every(Number.isFinite));
  poiCenter=center;poiTime=Date.now();drawPlaces();
 }catch(e){set('places','Не удалось получить данные. Попробуй позже.');}
 finally{$('category').disabled=false;}
};
