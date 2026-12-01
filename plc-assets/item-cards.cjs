module.exports = function itemCards(app) {
 function swap(pattern,value){if(!pattern.test(app))throw Error('Missing item card source '+pattern);app=app.replace(pattern,value);}
 const logic = `
 const pointType=signal=>({0:'自定义监测',1:'温度监测',2:'湿度监测',3:'压力监测',4:'压力监测',5:'压力监测',6:'液位监测',7:'液位监测',8:'流量监测',9:'流量监测'}[signal.unitCode]);
 const cardBase=computed(()=>state.signals.filter(signal=>matchDeviceFields(getDevice(signal.deviceId))&&(!typeFilter.value||pointType(signal)===typeFilter.value)));
 const pointLabel=signal=>({0:'自定义',1:'温度',2:'湿度',3:'压力',4:'压力',5:'压力',6:'水位',7:'水位',8:'流量',9:'流量'}[signal.unitCode]);
 const monitoringCards=computed(()=>{
  const groups=new Map();
  const score=signal=>(M.active(state,signal)?100:0)+(signal.code==='HUM'&&!getDevice(signal.deviceId).online?50:0)+(getDevice(signal.deviceId).online?10:0)+([0,1,2,5,6,8].includes(signal.unitCode)?1:0);
  cardBase.value.filter(signal=>!statusFilter.value||(statusFilter.value==='离线'?!getDevice(signal.deviceId).online:statusFilter.value==='隐患'?!!M.active(state,signal):true)).forEach(signal=>{const label=pointLabel(signal),current=groups.get(label);if(!current||score(signal)>score(current))groups.set(label,signal);});
  return [...groups.values()].map(signal=>({signal,label:pointLabel(signal),device:getDevice(signal.deviceId),gauge:gaugeData(signal)}));
 });
 const monitoringDeviceIds=computed(()=>new Set(cardBase.value.map(signal=>signal.deviceId)));
 function gaugeData(signal){
  const range=signal.high-signal.low,min=signal.code==='TEMP'?signal.low-range*.4:Math.max(0,signal.low-range*.4),max=signal.high+range*.4;
  const ratio=value=>Math.max(0,Math.min(1,(value-min)/(max-min)));
  const point=(fraction,radius)=>{const angle=(135+fraction*270)*Math.PI/180;return {x:150+radius*Math.cos(angle),y:140+radius*Math.sin(angle)};};
  const arc=(from,to)=>{const first=point(from,102),last=point(to,102);return 'M'+first.x+' '+first.y+'A102 102 0 '+((to-from)*270>180?1:0)+' 1 '+last.x+' '+last.y;};
  return {arcs:[{path:arc(0,ratio(signal.low)),color:'#ef2f4f'},{path:arc(ratio(signal.low),ratio(signal.high)),color:'#12a36a'},{path:arc(ratio(signal.high),1),color:'#d98600'}],ticks:Array.from({length:9},(_,index)=>{const fraction=index/8,value=min+(max-min)*fraction;return {inner:point(fraction,97),outer:point(fraction,106),labelPoint:point(fraction,80),label:Math.abs(value)>=10000?(value/1000).toFixed(0)+'k':Number(value.toFixed(signal.dot>1?2:signal.dot)).toString()};}),needle:point(ratio(signal.value),72)};
 }
 `;
 swap(/return \{detailMonitorState,currentMonitorEvents,curveRange,/, logic+'return {monitoringCards,pointType,detailMonitorState,currentMonitorEvents,curveRange,');
 swap(/const typeOptions=computed\([^;]+;/, "const typeOptions=computed(()=>[...new Set(state.signals.map(pointType))].map(type=>({label:type,value:type})));");
 swap(/\(!typeFilter.value\|\|device.type===typeFilter.value\)&&/, '');
 swap(/if\(page.value==='devices'\)return \[[^\n]+/, "if(page.value==='devices')return [{label:'设备总数',value:monitoringDeviceIds.value.size,unit:'台',icon:'device',color:'#0879ff',filter:null},{label:'离线',value:state.devices.filter(device=>monitoringDeviceIds.value.has(device.id)&&!device.online).length,unit:'台',icon:'clock',color:'#8190a5',filter:'离线'},{label:'隐患',value:new Set(cardBase.value.filter(signal=>M.active(state,signal)).map(signal=>signal.deviceId)).size,unit:'台',icon:'alarm',color:'#d98600',filter:'隐患'}];");
 swap(/<div v-if="page==='devices'" class="cards">[\s\S]*?<\/article><prod-empty-state v-if="!visibleDevices.length"\/><\/div>/, `<div v-if="page==='devices'" class="cards item-gauge-cards"><article class="device-card item-gauge-card" v-for="card in monitoringCards" :key="card.signal.id"><div class="item-card-head"><h2>{{card.signal.name}}<span class="item-unit">（{{card.signal.unit}}）</span></h2><span class="connection-state" :class="{offline:!card.device.online}">⏻ {{card.device.online?'在线':'离线'}}</span><span class="device-health" :class="MISSING"><i></i>{{pointHazard(card.signal)?'隐患':'正常监视'}}</span></div><svg class="item-gauge" viewBox="0 0 300 255" role="img" :aria-label="card.signal.name+' '+showValue(card.signal)"><path v-for="(arc,index) in card.gauge.arcs" :key="index" :d="arc.path" :stroke="card.device.online?arc.color:'#94a3b8'" stroke-width="7" fill="none"/><g v-for="(tick,index) in card.gauge.ticks" :key="index"><line :x1="tick.inner.x" :y1="tick.inner.y" :x2="tick.outer.x" :y2="tick.outer.y" stroke="white" stroke-width="2"/><text :x="tick.labelPoint.x" :y="tick.labelPoint.y+4" text-anchor="middle" fill="#8190a5" font-size="11">{{tick.label}}</text></g><line x1="150" y1="140" :x2="card.gauge.needle.x" :y2="card.gauge.needle.y" :stroke="card.device.online?'#12a36a':'#8190a5'" stroke-width="5" stroke-linecap="round"/><circle cx="150" cy="140" r="6" :fill="card.device.online?'#12a36a':'#8190a5'"/><text x="150" y="210" text-anchor="middle" fill="#24344d" font-size="28" font-weight="500">{{card.signal.value.toFixed(card.signal.dot)}}</text><text x="150" y="230" text-anchor="middle" fill="#8190a5" font-size="12">{{card.signal.unit}}{{card.device.online?'':' · 最后有效读数'}}</text></svg><div class="item-source">{{card.device.name}} · {{card.device.location}}</div><div class="card-footer"><span class="unit-name">来宾广投新材料</span><n-button text type="primary" @click="open('device',card.device.id)">详情 ≫</n-button></div></article><prod-empty-state v-if="!monitoringCards.length"/></div>`.replace('MISSING', "pointHazard(card.signal)?'hazard':'healthy'"));
 swap(/return \{monitoringCards,pointType,/, "const pointHazard=signal=>!!M.active(state,signal);return {pointHazard,monitoringCards,pointType,");
 app=app.replaceAll("page==='devices'?visibleDevices.length:tableRows.length", "page==='devices'?monitoringCards.length:tableRows.length").replaceAll("page==='devices'?'台':page==='signals'?'条':'起'", "page==='devices'?'项':page==='signals'?'条':'起'");
 swap(/:visibleDevices.value.map\(d=>\[d.id,d.name,d.area,d.mac,d.imei\|\|'',deviceStatus\(d\),fmt\(d.lastSeen\),pending\(d.id\).length\]\)/, ":monitoringCards.value.map(card=>[card.device.id,card.device.name,card.device.imei,pointType(card.signal),card.signal.name,card.signal.value,card.signal.unit,card.signal.low,card.signal.high,card.device.online?'在线':'离线',pointHazard(card.signal)?'隐患':'正常监视',fmt(card.signal.updatedAt)])");
 swap(/\['设备编号','设备名称','区域','MAC','IMEI','状态','最近通信','待处理事件'\]/, "['设备编号','设备名称','IMEI','设备类型','监测项','当前值','单位','下限','上限','在线状态','监测状态','更新时间']");
 app=app.replace('<h2>{{card.signal.name}}<span class="item-unit">（{{card.signal.unit}}）</span></h2>', '<h2>{{({温度:"温度监测装置",湿度:"湿度监测装置",压力:"水压监测装置",水位:"水位监测装置",流量:"流量监测装置",自定义:"自定义监测装置"})[card.label]}}</h2>');
 app=app.replace('<div class="item-source">{{card.device.name}} · {{card.device.location}}</div>', '');
 app=app.replace('<svg class="item-gauge"', '<svg :class="{\'water-level-gauge\':card.label===\'水位\'}" class="item-gauge"');
 app=app.replace('<line x1="150" y1="140"', '<line v-if="card.label!==\'水位\'" x1="150" y1="140"');
 app=app.replace('<circle cx="150" cy="140"', '<path v-if="card.label===\'水位\'" :d="\'M\'+(card.gauge.needle.x)+\' \'+card.gauge.needle.y+\'L146 146L154 134Z\'" fill="#f4cf5b"/><circle v-if="card.label!==\'水位\'" cx="150" cy="140"');
 app=app.replace('card.signal.name,card.signal.value', 'card.label,card.signal.value');
 swap(/const pointType=signal=>/, "const cardPageSize=ref(6);const pagedMonitoringCards=computed(()=>monitoringCards.value.slice((pageNo.value-1)*cardPageSize.value,pageNo.value*cardPageSize.value));const pointType=signal=>");
 swap(/return \{pointHazard,/, 'return {cardPageSize,pagedMonitoringCards,pointHazard,');
 app=app.replace('v-for="card in monitoringCards"', 'v-for="card in pagedMonitoringCards"');
 swap(/<div class="system-tab" v-if="page==='devices'"><span class="pill blue">PLC 设备监测系统<\/span><\/div>/, '');
 swap(/<p>\{\{page==='devices'\?/, '<p v-if="page!==\'devices\'">{{page===\'devices\'?');
 swap(/<div class="actions"><span class="aux muted"><i class="live-dot"/, '<div class="actions" v-if="page!==\'devices\'"><span class="aux muted"><i class="live-dot"');
 const filterStart=app.indexOf('<div class="filters" v-if="page===\'devices\'">');
 const filterEnd=app.indexOf('<div class="filters" v-else>',filterStart);
 if(filterStart<0||filterEnd<0)throw Error('Device filter boundaries missing');
 const deviceFilterMarkup=app.slice(filterStart,filterEnd).replace('<n-button @click="clear">重置</n-button>', '');
 app=app.slice(0,filterStart)+app.slice(filterEnd);
 app=app.replace('<div class="filters" v-else>', '<div class="filters" v-if="page!==\'devices\'">');
 const metricStart=app.indexOf('<div class="metrics"');
 app=app.slice(0,metricStart)+deviceFilterMarkup+app.slice(metricStart);
 swap(/<n-button @click="exportRows">导出<\/n-button>/, '<n-button v-if="page!==\'devices\'" @click="exportRows">导出</n-button>');
 swap(/<div class="pagination" v-if="page!=='devices'&&tableRows.length">/, '<div class="pagination" v-if="page===\'devices\'"><span class="aux muted">共 {{monitoringCards.length}} 项</span><n-pagination v-model:page="pageNo" v-model:page-size="cardPageSize" :item-count="monitoringCards.length" :page-sizes="[3,6,12]" show-size-picker :page-slot="5" @update:page-size="changeFilter"/></div><div class="pagination" v-if="page!==\'devices\'&&tableRows.length">');
 app=app.replace('<div class="panel">', '<div class="panel" :class="{\'compact-device-panel\':page===\'devices\'}">');
 return app;
};
module.exports.compactStyles=`
.compact-device-panel{gap:10px}
.compact-device-panel .page-head h1{line-height:1.4}
.compact-device-panel>.filters{padding:10px 12px;gap:16px;align-items:center}
.compact-device-panel>.filters .filter{display:flex;align-items:center;gap:8px;min-width:0;flex:1 1 0}
.compact-device-panel>.filters .filter>label{margin:0;flex:none;white-space:nowrap}
.compact-device-panel>.filters .filter>.n-select,.compact-device-panel>.filters .filter>.n-input{flex:1;min-width:0}
.compact-device-panel .metric{height:66px;padding:8px 14px;gap:12px}
.compact-device-panel .metric-icon{height:34px;width:34px}
.compact-device-panel .metric-num{font-size:26px;margin-top:2px}
.compact-device-panel .list-section{gap:8px}
.compact-device-panel .section-head{min-height:26px}
.compact-device-panel .item-gauge-cards{height:0;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));grid-auto-rows:calc((100% - 10px)/2);gap:10px;padding:0 2px 0 0;align-content:start}
.compact-device-panel .item-gauge-card{height:100%;padding:10px 12px 0;display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-height:0;align-self:stretch;overflow:hidden}
.compact-device-panel .item-card-head{gap:6px;min-height:22px}
.compact-device-panel .item-card-head h2{min-width:0;font-size:14px}
.compact-device-panel .item-card-head .connection-state{font-size:12px}
.compact-device-panel .item-gauge{height:100%;width:100%;min-height:0;margin:0}
.compact-device-panel .item-gauge-card .card-footer{margin:0 -12px;padding:7px 12px;min-height:36px}
.compact-device-panel .pagination{min-height:32px}
@media(max-width:1000px){.compact-device-panel>.filters{gap:10px}.compact-device-panel>.filters .filter{gap:5px}.compact-device-panel .item-gauge-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:650px){.compact-device-panel>.filters{flex-wrap:wrap}.compact-device-panel>.filters .filter{flex:1 1 100%}.compact-device-panel .item-gauge-cards{grid-template-columns:1fr;grid-template-rows:none;grid-auto-rows:240px}}
`;
module.exports.styles='.item-gauge-card{padding:16px 18px 18px}.item-card-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.item-card-head h2{font-size:14px;flex:1;min-width:100px}.item-card-head .device-health{margin-left:auto}.item-unit{font-size:12px;color:var(--muted)}.item-gauge{width:100%;height:235px;display:block;margin-top:10px}.item-source{font-size:12px;color:var(--muted);margin:0 0 12px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.item-gauge-cards{grid-template-columns:repeat(3,minmax(260px,1fr))}@media(max-width:1250px){.item-gauge-cards{grid-template-columns:repeat(2,minmax(260px,1fr))}}@media(max-width:850px){.item-gauge-cards{grid-template-columns:1fr}}';
