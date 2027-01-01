const assert=require("node:assert/strict");
const {matchRoad,progress}=require("./src/main/assets/logic.js");
const p=[52,13],road=(v,x=13)=>({tags:{maxspeed:v},points:[[51.999,x],[52.001,x]]});
const a=road('50');
assert.equal(matchRoad(p,4,0,[a]).limit,50);
assert.equal(matchRoad(p,4,180,[a]).limit,50);
assert.equal(matchRoad(p,4,90,[a]),null);
assert.equal(matchRoad(p,30,0,[a]),null);
assert.equal(matchRoad(p,5,0,[a,road('30',13.00005)]),null);
for(const value of ['none','signals','DE:urban','50 mph',undefined])assert.equal(matchRoad(p,5,0,[road(value)]).limit,null);
for(const k of ['maxspeed:conditional','maxspeed:forward','maxspeed:backward']){
 const b=road('50');b.tags[k]='30';assert.equal(matchRoad(p,4,0,[b]).limit,null);
}
assert.ok(Math.abs(progress(p,a.points,0).at-111)<1);
console.log('14 checks passed');

const {ranked,command}=require('./src/main/assets/logic.js');
const route=(distance,duration)=>({geometry:{coordinates:[[1,distance]]},legs:[{steps:[{}]}],distance,duration});
const a1=route(600,180),b1=route(850,120);
assert.deepEqual(ranked([a1,b1,a1]).map(o=>o.title),['Самый быстрый','Самый короткий']);
assert.equal(ranked([a1])[0].title,'Единственный вариант');
assert.equal(ranked([b1,route(950,230)])[0].title,'Быстрый и короткий');
assert.deepEqual(command('Из Берлина в Гамбург'),['Берлина','Гамбург']);
assert.deepEqual(command('Проложи маршрут от вокзала до аэропорта'),['вокзала','аэропорта']);
assert.deepEqual(command('До вокзала'),[null,'вокзала']);
console.log('6 route checks passed');
