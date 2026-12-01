(function(root){
'use strict';
const copy=x=>JSON.parse(JSON.stringify(x));
const stamp=()=>new Date().toISOString();
function seed(){
 const defs=[['液位','mm','分配流槽入口（主流槽）液位高度',218],['压力','MPa','铸造机结晶器进水压力',.42],['流量','Nm³/Hr','铸造机结晶器进水水流量',82.5],['压力','MPa','铸造机应急水压力',.32],['温度','℃','铸井排水（回水）温度与冷却水进水温度的差值',8.2],['温度','℃','铸造机铸造铝液（盘前）温度',705],['速度','mm/min','铸造机铸造速度',65],['温度','℃','铸造机铸井排水（回水）温度',62],['温度','℃','铸造机冷却水进水温度',28],['流量偏差值','Nm³/Hr','水流量偏差值',6.2],['长度','mm','铸造长度',3280],['液位','mm','浇铸炉（保温炉）出口流槽液位',265],['液位变化值','mm/s','浇铸炉铝液出口液位变化值（突降）',.3],['液位变化值','mm/s','分配流槽（或模盘）入口液位变化值（突降）',.2]];
 const devices=['S801','S802'].map((id,index)=>({id,name:id,imei:index===0?'20261112142908332575':'20261112142959930530',equipmentCode:index===0?'20261112142908332575':'20261112142959930530',type:'PLC工业控制设备',area:'铸造区域',location:index===0?'C区 / 1层 / 厂区冷媒站':'未录入',owner:'值班员（演示）',online:true,lastSeen:stamp(),mac:'02:11:22:33:44:0'+(index+1)}));
 const limits={1:[200,230,300],2:[null,null,.55],4:[null,null,.25],8:[85,85,85],9:[45,45,45],12:[280,290,300],15:[null,null,300],16:[200,230],18:[null,null,null,null,.2],22:[85,85,85],23:[45,45,45],24:[20,30,30],26:[280,290,300],29:[null,null,3,2.2,2.2],30:[null,null,3,2.2,2.2]};
 const signals=[];devices.forEach((device,index)=>{const rows=[...defs,['液位','m','供水水池水箱（高位水池、应急水池、应急水箱）液位高度',2.65]];rows.forEach((row,offset)=>{const address=offset===14?29+index:index*14+offset+1,raw=limits[address]||[],thresholds={high:raw[0]??null,highHigh:raw[1]??null,highHighHigh:raw[2]??null,low:raw[3]??null,lowLow:raw[4]??null,lowLowLow:raw[5]??null};const highs=[thresholds.high,thresholds.highHigh,thresholds.highHighHigh].filter(value=>value!==null),lows=[thresholds.low,thresholds.lowLow,thresholds.lowLowLow].filter(value=>value!==null);signals.push({id:device.id+'-PT-'+address,deviceId:device.id,code:'PT-'+address,name:(index+1)+'#'+row[2],project:row[0],unit:row[1],unitCode:row[0]==='温度'?1:row[0]==='压力'?5:row[1]==='mm'?7:row[1]==='m'?6:8,address,value:address===1?245:address===4?.22:row[3],dot:row[1]==='mm'?0:2,thresholds,high:highs.length?Math.min(...highs):null,low:lows.length?Math.max(...lows):null,recovery:highs.length?Math.min(...highs):null,lowRecovery:lows.length?Math.max(...lows):null,kind:'数值',source:'平台规则',enabled:true,quality:'有效',updatedAt:stamp()});});});const state={version:3,devices,signals,events:[],sequence:0};signals.forEach(signal=>evaluate(state,signal,stamp()));return state;
 }
function pointThresholds(state,s){return state.monitorDeviceConfigs?.[s.deviceId]?.points.find(point=>point.sourceSignalId===s.id)?.thresholds||s.thresholds||{};}
 function band(state,s){const thresholds=pointThresholds(state,s);for(const [key,name,direction] of [['highHighHigh','上上上限','high'],['highHigh','上上限','high'],['high','上限','high'],['lowLowLow','下下下限','low'],['lowLow','下下限','low'],['low','下限','low']]){const limit=thresholds[key];if(typeof limit==='number'&&Number.isFinite(limit)&&(direction==='high'?s.value>=limit:s.value<=limit))return {key,name,direction,limit};}return null;}
 function alarming(s){return !!band({},s);}
 function recovered(s){return !alarming(s);}
 function clearUnconfiguredWarnings(state,deviceId){
   for(const event of state.events){
     if(event.condition==='已恢复'||(deviceId&&event.deviceId!==deviceId))continue;
     const signal=state.signals.find(point=>point.id===event.signalId);
     if(!signal||Object.values(pointThresholds(state,signal)).some(Number.isFinite))continue;
     const time=state.monitorDeviceConfigs?.[event.deviceId]?.updatedAt||stamp();
     event.condition='已恢复';
     event.recoveredAt=time;
     event.logs.push({at:time,title:'阈值预警解除',text:'测点已清空全部阈值'});
   }
 }
 function active(state,s){return state.events.find(event=>event.signalId===s.id&&event.condition!=='已恢复');}
 function evaluate(state,s,time){const device=state.devices.find(item=>item.id===s.deviceId);let event=active(state,s);if(!device.online||s.quality!=='有效'){if(event)event.condition='状态未知';return;}const current=s.enabled?band(state,s):null;if(event&&(!current||event.direction!==current.direction)){event.condition='已恢复';event.recoveredAt=time;event.logs.push({at:time,title:'信号恢复',text:'原异常方向已恢复'});event=null;}if(!current)return;if(event){event.condition='异常中';event.currentThreshold=current.limit;event.lastTriggeredAt=time;if(event.currentBand!==current.name){event.currentBand=current.name;event.logs.push({at:time,title:'预警档位变化',text:current.name});}return;}state.sequence++;state.events.unshift({id:'EV-'+Date.now()+'-'+state.sequence,signalId:s.id,deviceId:s.deviceId,signalName:s.name,deviceName:device.name,location:device.location,alarmCode:current.name+'预警',currentBand:current.name,currentThreshold:current.limit,direction:current.direction,source:s.source,level:'预警',triggerValue:s.value,unit:s.unit,threshold:current.limit,recoveryThreshold:null,status:'未处理',condition:'异常中',occurredAt:time,lastTriggeredAt:time,recoveredAt:null,startedAt:null,completedAt:null,handler:null,logs:[{at:time,title:'预警触发',text:current.name}]});}
function display(s){return s.kind==='状态'?(s.value===1?'报警':'正常'):`${s.value.toFixed(s.dot)} ${s.unit}`;}
function update(state,id,value,time=stamp()){
 const s=state.signals.find(x=>x.id===id);if(!s)throw Error('信号不存在');const d=state.devices.find(x=>x.id===s.deviceId);if(!d.online)throw Error('采集设备离线，不能更新测点');
 const n=Number(value);if(!Number.isFinite(n)||s.kind==='状态'&&![0,1].includes(n))throw Error('无效测点值');
 if(s.updatedAt&&time<s.updatedAt)throw Error('旧数据不能覆盖最新测点');s.value=n;s.updatedAt=time;s.quality='有效';d.lastSeen=time;evaluate(state,s,time);
}
function connect(state,id,online){const d=state.devices.find(x=>x.id===id);d.online=online;d.lastSeen=online?stamp():d.lastSeen;state.signals.filter(s=>s.deviceId===id).forEach(s=>{s.quality='过期';evaluate(state,s,stamp());});}
function handle(state,id,action,text,by='值班员（演示）'){
 const e=state.events.find(x=>x.id===id);if(!e)throw Error('事件不存在');if(e.status==='完成处理')throw Error('事件已完成处理');
 const t=stamp();if(action==='开始处理'){if(e.status!=='未处理')throw Error('事件已开始处理');e.status='处理中';e.startedAt=t;e.handler=by;}
 else {if(!text||!text.trim())throw Error('请填写处理说明');if(action==='完成处理'){if(e.condition!=='已恢复')throw Error('信号尚未恢复，暂不能完成处理');e.status='完成处理';e.startedAt=e.startedAt||t;e.completedAt=t;e.handler=by;}else if(action!=='补充记录')throw Error('未知操作');}
 e.logs.push({at:t,title:action,text:text?text.trim():'已接收事件并开始核实。',by});
}
function crc(bytes){let c=65535;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=c&1?(c>>>1)^40961:c>>>1;}return c;}
function parse(hex){const b=Uint8Array.from(hex.trim().split(/\s+/).map(x=>parseInt(x,16)));if(b.length<7||b[0]!==170||b[1]!==85)throw Error('帧头错误');const v=new DataView(b.buffer),l=v.getUint16(2);if(b.length!==l+6)throw Error('长度错误');if(crc(b.slice(4,4+l))!==v.getUint16(4+l,true))throw Error('CRC错误');const mac=Array.from(b.slice(5,11),x=>x.toString(16).padStart(2,'0')).join(':').toUpperCase();if(b[4]===1){if(l!==7)throw Error('心跳长度错误');return {type:'心跳',mac};}if(b[4]!==2)throw Error('未知类型');const n=b[15];if(!n||l!==12+8*n)throw Error('测点数量错误');let points=[];for(let i=0;i<n;i++){const o=16+i*8,address=v.getUint16(o),dot=b[o+6];if(!address||dot>6)throw Error('测点字段错误');points.push({address,raw:v.getInt32(o+2),dot,unitCode:b[o+7],value:v.getInt32(o+2)/10**dot});}return {type:'数据',mac,timestamp:v.getUint32(11),points};}
const api={band,pointThresholds,clearUnconfiguredWarnings,seed,copy,evaluate,active,update,connect,handle,alarming,recovered,display,parse,crc};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PLCModel=api;
})(typeof globalThis!=='undefined'?globalThis:this);
