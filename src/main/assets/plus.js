'use strict';
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d;}catch(e){return d;}};
const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const prefs=Object.assign({rate:7,price:1.75,kind:'e10',reroute:true,rest:true,night:'auto',events:true},read('prefs',{}));
const saved=read('saved',{}),historyLog=read('history',[]);
let outside=0,lastRetry=0,stops=[],stopMarkers=[],poiTarget=null,alerts=[],spokenEvents=new Set(),session=null,alertTimer,eventEpoch=0,turnKey='',nextBreak=7200;
const deck=$('deck');
function note(msg){clearTimeout(alertTimer);set('alert',msg);$('alert').hidden=false;alertTimer=setTimeout(()=>$('alert').hidden=true,7500);}
function closeMore(){$('drawer').hidden=true;}
function title(text){const e=document.createElement('h3');e.textContent=text;deck.append(e);}
function para(text){const e=document.createElement('p');e.textContent=text;deck.append(e);return e;}
function page(name){$('drawer').hidden=false;deck.textContent='';deck.scrollTop=0;action(deck,'‹ Меню',menu);title(name);}
function number(label,key,min,max){
 const l=document.createElement('label'),i=document.createElement('input');i.type='number';i.value=prefs[key];i.min=min;i.max=max;i.step='0.001';
 i.onchange=()=>{if(i.validity.valid&&+i.value>=min){prefs[key]=+i.value;save('prefs',prefs);}else i.value=prefs[key];};
 l.append(label,i);deck.append(l);
}
function tick(label,key){
 const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.checked=!!prefs[key];
 i.onchange=()=>{prefs[key]=i.checked;save('prefs',prefs);};l.append(i,label);deck.append(l);
}
function selectPref(key,labels){
 const s=document.createElement('select');for(const [k,name] of Object.entries(labels))s.add(new Option(name,k));
 s.value=prefs[key];s.onchange=()=>{prefs[key]=s.value;save('prefs',prefs);night();};deck.append(s);
}
function menu(){
 $('drawer').hidden=false;deck.textContent='';deck.scrollTop=0;
 title('Поездка');
 for(const [name,fn] of [
 ['Маршрут и остановки',settingsPage],['Дом, работа и парковка',favorites],['Стоимость и цены АЗС',money],['Погода по пути',weather],['События на автобанах',eventsPage],['История и пробег',logs],['Помощник Harmonyx',assistantPage],
 ['Карты без интернета',offlinePage],['Ночной режим и отдых',displayPage],['Зеркальный HUD',()=>{closeMore();refreshHud();$('hud').hidden=false;}],
 ['Мини-окно',()=>{closeMore();callNative('pip');}],['Ключи сервисов',()=>callNative('keys')]])action(deck,name,fn);
 para('Harmonyx Drive 0.3 · тестовая версия. Настраивай до поездки. Подсказки не заменяют дорожные знаки.');
}
$('more').onclick=menu;$('closeMore').onclick=closeMore;
$('alert').onclick=()=>$('alert').hidden=true;
function offlinePage(){
 page('Офлайн-карты');
 para('Скачай .map для своего региона из каталога Mapsforge и импортируй файл. В просмотрщике доступен GPS и линия последней начатой поездки. Поиск, новый расчёт и подсказки работают в основном режиме с интернетом.');
 action(deck,'Открыть карты и импорт',()=>callNative('maps'));
 action(deck,'Удалить сохранённую линию',()=>{if(window.Offline)Offline.savePath('');note('Линия удалена');});
}
function displayPage(){
 page('Экран и отдых');selectPref('night',{auto:'Авто · система или 20:00–07:00',light:'Светлая тема',dark:'Ночная тема'});
 tick('Напомнить об отдыхе через 2 часа движения','rest');
 tick('События Autobahn на немецких трассах','events');
 para('В режиме HUD цифры зеркальные для отражения. Проверь читаемость на стоянке. Мини-окно требует разрешения Android на картинку в картинке.');
}
function night(){const h=new Date().getHours();document.body.classList.toggle('dark',prefs.night==='dark'||prefs.night==='auto'&&(h>=20||h<7||matchMedia('(prefers-color-scheme: dark)').matches));}
night();setInterval(night,60000);
function refreshHud(){set('hudSpeed',$('speed').textContent);set('hudLimit',' / '+$('limit').textContent);set('hudNext',$('turn').hidden?'км/ч':$('next').textContent);}
$('exitHud').onclick=()=>$('hud').hidden=true;
function sharePlaces(){
 save('saved',saved);
 callNative('auto?places='+encodeURIComponent(JSON.stringify(Object.entries(saved).map(([name,p])=>({name,lat:p[0],lon:p[1]})))));
}
function remember(name,p){
 if(!p){para('Нет GPS или выбранной точки');return;}
 saved[name]=p.slice();sharePlaces();favorites();
}
function favorites(){
 page('Мои места');para('Избранное доступно Android Auto в разделе мест. При выборе откроется навигатор автомобиля.');
 for(const n of ['Дом','Работа','Парковка']){
  title(n);if(saved[n]){
   para(saved[n].map(v=>v.toFixed(5)).join(' · '));
   action(deck,'Поехать · '+n,()=>{closeMore();destination(saved[n],n);});
   action(deck,'Удалить',()=>{delete saved[n];sharePlaces();favorites();});
  }
  action(deck,'Сохранить текущий GPS',()=>remember(n,here));
  if(goal)action(deck,'Сохранить пункт назначения',()=>remember(n,goal));
  action(deck,'Сохранить центр карты',()=>{const c=map.getCenter();remember(n,[c.lat,c.lng]);});
 }
}
function settingsPage(){
 page('Настройка маршрута');
 tick('Избегать платных дорог','tolls');tick('Избегать автобанов','highways');tick('Избегать паромов','ferry');
 tick('Автоперерасчёт при отклонении','reroute');tick('Маршруты с пробками · ключ TomTom','traffic');
 para('Исключения являются предпочтениями. Дороги могут остаться в маршруте. TomTom получает выбранные точки при расчёте. Без него расчёт ведёт Valhalla.');
 title('Остановки · до пяти');
 stops.forEach((v,i)=>action(deck,(i+1)+'. '+v.name+'  ×',()=>{stops.splice(i,1);drawStops();settingsPage();}));
 action(deck,'＋ Добавить центр карты',()=>{const c=map.getCenter();addStop([c.lat,c.lng],'Точка '+(stops.length+1));});
 action(deck,'＋ Найти по адресу',()=>{
  const q=document.createElement('input');q.placeholder='Город, адрес';deck.append(q);
  action(deck,'Найти остановку',async()=>{if(!q.value.trim())return;try{const items=await lookup(q.value);if(!items.length)para('Не найдено');for(const r of items)action(deck,r.display_name,()=>addStop(coords(r),r.display_name.split(',')[0]));}catch(e){para('Повтори поиск позже');}});q.focus();
 });
 if(goal)action(deck,'Пересчитать',()=>{closeMore();if(route&&here){origin=null;set('from','Откуда · GPS');}finishLog();build();});
}
function drawStops(){
 stopMarkers.forEach(m=>m.remove());
 stopMarkers=stops.map((s,i)=>L.marker(s.p,{icon:L.divIcon({className:'pin',html:String(i+1),iconSize:[28,28]})}).addTo(map));
}
function clearStops(){stops=[];drawStops();}
function addStop(p,name){
 if(stops.length>=5){note('Уже добавлено пять остановок');return;}
 stops.push({p,name});drawStops();closeMore();
 if(goal){if(route&&here){origin=null;set('from','Откуда · GPS');}finishLog();build();}else note('Остановка добавлена. Выбери конечный адрес.');
}
function estimate(m){const l=m*prefs.rate/100000;return l.toFixed(1)+' л · '+(l*prefs.price).toFixed(2)+' €';}
function tripInfo(){return route?{distance:Math.max(0,route.length-route.at),points:route.points}:options[picked]?{distance:options[picked].r.distance,points:options[picked].r.geometry.coordinates.map(c=>[c[1],c[0]])}:null;}
function money(){
 page('Топливо и стоимость');
 number('Расход, л/100 км','rate',0.1,100);number('Цена, €/л','price',0.01,20);
 selectPref('kind',{e10:'Super E10',e5:'Super E5',diesel:'Diesel'});
 para('Начальные значения примерные. Укажи свои. Расчёт учитывает только топливо.');
 action(deck,'Обновить расчёт',money);
 if(options.length)options.forEach(o=>para(o.title+' · '+estimate(o.r.distance)));
 else if(route)para('До финиша · '+estimate(tripInfo().distance));
 action(deck,'Цены поблизости · 10 км',()=>prices(here||map.getCenter()));
 if(tripInfo())action(deck,'Цены по пути · впереди',()=>prices(ahead(15)));
 para('Tankerkönig · Германия · нужен личный ключ. Учитываются открытые АЗС с указанной ценой.');
}
async function prices(point){
 page('Цены Tankerkönig');const feedback=para('Проверяю цены…');
 try{
  const c=L.latLng(point),r=await api('fuel',{lat:c.lat.toFixed(4),lon:c.lng.toFixed(4)});
  if(!r.ok)throw Error();
  const stations=r.stations.filter(s=>s.isOpen&&s[prefs.kind]>0).sort((a,b)=>a[prefs.kind]-b[prefs.kind]).slice(0,12);
  feedback.textContent=stations.length?prefs.kind.toUpperCase()+' · €/л · Tankerkönig':'Нет доступных цен';
  if(!feedback.isConnected)return;
  stations.forEach(s=>action(deck,s[prefs.kind].toFixed(3)+' € · '+s.name+' · '+s.dist+' км',()=>{prefs.price=s[prefs.kind];save('prefs',prefs);closeMore();if(goal)addStop([s.lat,s.lng],s.name);else destination([s.lat,s.lng],s.name);}));
 }catch(e){feedback.textContent='Нет данных. Проверь ключ Tankerkönig и подключение.';}
}

function tomRoutes(data){
 return data.routes.map(r=>{
  const coords=r.legs.flatMap(l=>l.points.map(p=>[p.longitude,p.latitude])),d=r.summary;
  const steps=r.guidance.instructions.map((s,i,a)=>{
   const m=s.maneuver||'',end=i===a.length-1,delta=(a[i+1]?.routeOffsetInMeters??d.lengthInMeters)-s.routeOffsetInMeters;
   return {distance:Math.max(0,delta),name:s.street||'',maneuver:{type:end?'arrive':'turn',short:end?'Финиш':m.includes('LEFT')?'Налево':m.includes('RIGHT')?'Направо':m.includes('U_TURN')?'Разворот':s.message||'Далее',instruction:s.message}};
  });
  return {distance:d.lengthInMeters,duration:d.travelTimeInSeconds,delay:d.trafficDelayInSeconds,traffic:true,geometry:{coordinates:coords},legs:[{steps}]};
 });
}
async function routesFor(start){
 const response=await api(prefs.traffic?'traffic':'route',{lat:start[0],lon:start[1],x:goal[1],y:goal[0],via:JSON.stringify(stops.map(v=>v.p)),highways:+!!prefs.highways,tolls:+!!prefs.tolls,ferry:+!!prefs.ferry});
 return prefs.traffic?{routes:tomRoutes(response)}:response;
}
function offRoute(){
 $('lanes').textContent='';
 if(!session||!prefs.reroute||!here||active||snapshot[1]>20||snapshot[0]<5||++outside<5||Date.now()-lastRetry<30000)return;
 lastRetry=Date.now();outside=0;origin=null;if(sourcePin)sourcePin.remove();set('from','Откуда · GPS');
 build(true);
}
function beginTrip(data,auto){
 if(!auto||!session){finishLog();session={start:Date.now(),meters:0,moving:0,last:null};nextBreak=7200;}
 outside=0;turnKey='';resetEvents();
 if(window.Offline)Offline.savePath(route.points.map(p=>p.join(',')).join('\n'));
 if(prefs.events&&!data.traffic)loadEvents(data);
}
function recordFix(){
 if(!session||!route||!snapshot)return;
 const t=Date.now(),s=session,dt=s.last?(t-s.last.t)/1000:0;
 if(dt>0&&dt<8&&snapshot[1]<=20&&snapshot[0]>3){
  const m=L.latLng(here).distanceTo(s.last.p);
  if(m<=dt*80+10){s.meters+=m;s.moving+=dt;}
 }
 s.last={t,p:here};
 if(s.moving>=nextBreak&&prefs.rest){note('Два часа в пути · пора отдохнуть');say('Найдите безопасное место для отдыха');nextBreak+=7200;}
 if(stops.length&&L.latLng(here).distanceTo(stops[0].p)<45){stops.shift();drawStops();}
}
function finishLog(){
 if(!session)return;
 clearTimeout(eventTimer);const s=session;session=null;
 if(s.meters>10){
  historyLog.unshift({name:goalName,date:s.start,meters:s.meters,moving:s.moving});
  historyLog.splice(100);save('history',historyLog);
 }
}
function logs(){
 page('История поездок');
 const total=historyLog.reduce((v,r)=>v+r.meters,0);
 para('Последние '+historyLog.length+' поездок · '+distance(total));
 if(session)para('Сейчас в пути · '+distance(session.meters));
 if(historyLog.length)action(deck,'Очистить историю',()=>{historyLog.length=0;save('history',[]);logs();});
 historyLog.forEach(r=>para(new Date(r.date).toLocaleDateString('ru')+' · '+r.name+' · '+distance(r.meters)+' · '+minutes(r.moving)));
}
function laneHint(s,gap){
 const panel=$('lanes');panel.textContent='';
 if(gap>450)return;
 const arr=s.intersections?.[0]?.lanes;
 if(arr&&arr.some(l=>l.valid)){
  const signs={left:'←',right:'→',straight:'↑','slight left':'↖','slight right':'↗','sharp left':'←','sharp right':'→',uturn:'↶'};
  for(const l of arr){
   const el=document.createElement('span');el.textContent=(l.valid_indication?[l.valid_indication]:l.indications).map(x=>signs[x]||'·').join('');
   el.className=l.valid?'good':'';panel.append(el);
  }
 }
 if(gap<250&&gap>45&&/sharp|uturn/.test(s.m.modifier||'')&&turnKey!==s.at){turnKey=s.at;note('Впереди резкий поворот или разворот');}
}
function ahead(mins){
 const t=tripInfo();if(!t)return here||map.getCenter();
 const time=route?route.seconds:options[picked].r.duration;
 let d=(route?route.at:0)+(route?route.length:t.distance)*mins*60/Math.max(1,time);
 for(let i=1;i<t.points.length;i++){
  const a=t.points[i-1],b=t.points[i],len=L.latLng(a).distanceTo(b);
  if(d<len)return a.map((n,j)=>n+(b[j]-n)*d/len);
  d-=len;
 }
 return t.points[t.points.length-1];
}
async function weather(){
 page('Погода по пути');para('Open-Meteo · текущая погода, не прогноз на время прибытия');
 const t=tripInfo(),list=t?[['Старт / сейчас',route&&here||t.points[0]],['Середина',t.points[Math.floor(t.points.length/2)]],['Финиш',goal]]:[['На карте',map.getCenter()]];
 for(const [name,point] of list){
  const p=L.latLng(point),row=para(name+' · загружаю…');
  try{
   const r=(await api('weather',{lat:p.lat.toFixed(2),lon:p.lng.toFixed(2)})).current,k=r.weather_code;
   row.textContent=name+' · '+r.temperature_2m+' °C · '+(k>=95?'гроза':k>=85?'снег':k>=80?'ливень':k>=70?'снег':k>=50?'осадки':k>=45?'туман':k>0?'облачность':'ясно')+' · ветер '+r.wind_speed_10m+' км/ч';
  }catch(e){row.textContent=name+' · нет данных';}
  if(!row.isConnected)return;
 }
}
let eventStatus='Начни поездку по немецкому автобану',eventTimer;
function resetEvents(){
 eventEpoch++;alerts=[];spokenEvents.clear();clearTimeout(eventTimer);set('lanes','');eventStatus='Нет активных данных';
}
async function loadEvents(data){
 const epoch=eventEpoch;
 const names=data.legs.flatMap(l=>l.steps.map(s=>(s.ref||'')+' '+(s.name||''))).join(' ');
 const ids=[...new Set((names.match(/\bA\s?\d{1,3}\b/g)||[]).map(x=>x.replace(' ','')))].slice(0,4);
 if(!ids.length){eventStatus='Номер автобана не определён';return;}
 const fresh=[];let errors=0;
 eventStatus='Обновление…';
 for(const road of ids)for(const kind of ['warning','roadworks']){
  if(eventEpoch!==epoch)return;
  try{
   const d=await api('events',{road,kind});
   if(eventEpoch!==epoch||!route)return;
   for(const e of (d[kind]||[])){
    if(e.future===true||!e.point)continue;
    const pos=e.point.split(',').map(Number);
    if(pos.length!==2||!pos.every(Number.isFinite))continue;
    const best=progress(pos,route.points,route.at);
    if(best.d<100)fresh.push({id:e.identifier||e.point,at:best.at,text:road+' · '+(kind==='roadworks'?'Ремонт':/Unfall/i.test(JSON.stringify(e))?'Авария':/Stau/i.test(JSON.stringify(e))?'Затор':'Предупреждение')+' · '+(e.title||e.subtitle||'')});
   }
  }catch(e){errors++;}
 }
 if(epoch!==eventEpoch)return;
 alerts=fresh.sort((a,b)=>a.at-b.at);eventStatus='Autobahn.de · '+ids.join(', ')+' · '+new Date().toLocaleTimeString('ru')+(errors?' · данные неполные':'');
 if(session&&prefs.events)eventTimer=setTimeout(()=>loadEvents(data),300000);
}
function routeAlerts(){
 if(!prefs.events||!session)return;
 const e=alerts.find(x=>x.at>=route.at&&x.at-route.at<1600&&!spokenEvents.has(x.id));
 if(e){spokenEvents.add(e.id);note(e.text);say('Рядом с маршрутом. '+e.text.split(' · ')[1]);}
}
function eventsPage(){
 page('События рядом с маршрутом');para(eventStatus);
 para('До четырёх автобанов Германии. Возможны события на встречной полосе. Направление и сроки проверь по знакам.');
 alerts.forEach(e=>para(distance(Math.max(0,e.at-(route?.at||0)))+' · '+e.text));
}
function assistantPage(){
 page('Помощник Harmonyx');para('Локальные команды · без обращения к платным моделям');
 const field=document.createElement('input');field.placeholder='Что найти по пути?';deck.append(field);
 action(deck,'Выполнить',()=>{if(!handleCommand(field.value))para('Выбери команду ниже или назови адрес через микрофон.');});
 title('Вопрос для Harmonyx AI');
 para('Автовыбор по правилам Harmonyx AI. Ключ вводится на телефоне. Только для планирования до поездки.');
 const pick=document.createElement('select');for(const n of ['Авто','Claude','DeepSeek'])pick.add(new Option(n,n));deck.append(pick);
 action(deck,'Подготовить вопрос',()=>{
  const text=field.value.trim();if(!text||text.length>700){note('Введи вопрос до 700 символов');return;}
  const provider=pick.value==='Авто'?modelFor(text):pick.value;
  callNative('assistant?model='+provider+'&q='+encodeURIComponent(text));
 });
 title('Примеры местных команд');
 for(const s of ['Найди дешёвую заправку по пути','Где поесть через 30 минут?','Сколько топлива до финиша?','Бесплатная парковка','Погода по пути','Поехать домой'])action(deck,s,()=>handleCommand(s));
}
async function addressFor(q,fn){
 closeMore();message('Ищу: '+q);
 try{
  const items=await lookup(q);
  message(items.length?'Выбери адрес':'Адрес не найден');
  for(const item of items)action($('results'),item.display_name,()=>{ $('results').hidden=true;fn(coords(item),item.display_name.split(',')[0]);});
 }catch(e){message('Поиск недоступен. Повтори позже.');}
}
function handleCommand(text){
 const t=text.toLowerCase(),mins=Number((t.match(/через\s+(\d+)/)||[])[1]||0);
 const via=t.match(/(?:маршрут|проехать|ехать|остановку).*?через\s+([^,]+?)(?:,?\s+(?:избегая|с уч[её]том|без)\s+.*|$)/);
 if(via){
  if(/пробок|пробки/.test(t)){prefs.traffic=true;save('prefs',prefs);}
  addressFor(via[1],addStop);return true;
 }
 const fuelDestination=t.match(/(?:сколько|рассчитай).*(?:бензин|топлив|литр).*?\s+до\s+(.+)/);
 if(fuelDestination&&!/финиш|конца/.test(fuelDestination[1])){addressFor(fuelDestination[1],destination);return true;}
 if(/деш[её]в|цен.*(азс|бензин)/.test(t)){prices(ahead(mins||15));return true;}
 if(/сколько.*(бензин|топлив|литр|стоит)|расход/.test(t)){
  const info=tripInfo();const msg=info?'Осталось примерно '+estimate(info.distance):'Сначала выбери маршрут';
  closeMore();note(msg);say(msg);return true;
 }
 if(/погод/.test(t)){weather();return true;}
 if(/домой|на работу|к машине/.test(t)){
  const n=t.includes('домой')?'Дом':t.includes('работу')?'Работа':'Парковка';closeMore();
  if(saved[n])destination(saved[n],n);else note('Сначала сохрани место: '+n);return true;
 }
 const cat=/поесть|кафе|ресторан/.test(t)?'Кафе и рестораны':/бесплатн.*парков/.test(t)?'Бесплатные парковки':/заправк|азс/.test(t)?'АЗС':null;
 if(cat){closeMore();poiTarget=L.latLng(mins?ahead(mins):here||map.getCenter());$('category').value=cat;$('near').click();return true;}
 return false;
}


function modelFor(text){
 const match=ROUTING.find(r=>new RegExp(r[1],'i').test(text));
 return match[2].find(n=>Object.hasOwnProperty.call(MODEL_NAMES,n))||'DeepSeek';
}
function aiResponse(text){page('Ответ Harmonyx AI');para(text);}
