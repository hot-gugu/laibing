(function(root){
'use strict';
const copy=x=>JSON.parse(JSON.stringify(x));
const stamp=()=>new Date().toISOString();
function seed(){
 const defs=[['TK-101','丙烯储罐 A','丙烯罐区','储罐',.72,28.6,26.8,62],['TK-102','丙烯储罐 B','丙烯罐区','储罐',.92,31.2,29.4,58],['TK-201','原料储罐','原料罐区','储罐',.48,27.2,25.1,71],['PU-301','循环水缓冲罐','公用工程区','缓冲罐',.36,24.6,23.3,45]];
 const devices=defs.map((d,i)=>({id:d[0],name:d[1],area:d[2],type:d[3],mac:`02:11:22:33:44:0${i+1}`,location:`${d[2]} / ${i+1} 号监测位置`,owner:'值班员（演示）',online:i!==3,lastSeen:i===3?new Date(Date.now()-120000).toISOString():stamp()}));
 let signals=[];
 defs.forEach((d,i)=>{
 const rows=[['P','罐压力','MPa',d[4],.85,.80,'PH','数值','平台规则'],['TG','气相温度','℃',d[5],40,38,'TH','数值','平台规则'],['TL','液相温度','℃',d[6],40,38,'TH','数值','平台规则'],['L','液位','%',d[7],85,80,'LH','数值','平台规则'],['ALM1','可燃气体一级报警','',i===2?1:0,null,null,'ALM1','状态','现场信号'],['ALM2','可燃气体二级报警','',0,null,null,'ALM2','状态','现场信号']];
 rows.forEach((r,j)=>signals.push({id:`${d[0]}-${r[0]}`,deviceId:d[0],code:r[0],name:r[1],unit:r[2],value:r[3],high:r[4],recovery:r[5],alarmCode:r[6],kind:r[7],source:r[8],address:j+1,dot:r[7]==='状态'?0:r[2]==='MPa'?2:1,unitCode:r[2]==='MPa'?5:r[2]==='℃'?1:r[2]==='%'?21:0,enabled:true,quality:i===3?'过期':'有效',updatedAt:i===3?new Date(Date.now()-120000).toISOString():stamp()}));
 });
 const state={version:1,devices,signals,events:[],sequence:0};
 signals.filter(s=>state.devices.find(d=>d.id===s.deviceId).online).forEach(s=>evaluate(state,s,stamp()));
 const s=signals.find(s=>s.id==='TK-101-TG');
 const historic={id:'EV-DEMO-HISTORY',signalId:s.id,deviceId:s.deviceId,signalName:s.name,deviceName:devices[0].name,location:devices[0].location,alarmCode:'TH',source:s.source,level:'一级',triggerValue:42.6,unit:s.unit,threshold:s.high,recoveryThreshold:s.recovery,status:'完成处理',condition:'已恢复',occurredAt:new Date(Date.now()-7200000).toISOString(),lastTriggeredAt:new Date(Date.now()-7200000).toISOString(),recoveredAt:new Date(Date.now()-6600000).toISOString(),startedAt:new Date(Date.now()-7000000).toISOString(),completedAt:new Date(Date.now()-6400000).toISOString(),handler:'值班员（演示）',logs:[{at:new Date(Date.now()-7200000).toISOString(),title:'报警触发',text:'气相温度达到演示高限'},{at:new Date(Date.now()-6600000).toISOString(),title:'信号恢复',text:'温度低于演示恢复限'},{at:new Date(Date.now()-6400000).toISOString(),title:'完成处理',text:'已核实并记录现场情况。',by:'值班员（演示）'}]};
 state.events.push(historic);return state;
}
function alarming(s){return s.kind==='状态'?s.value===1:s.high!==null&&s.value>=s.high;}
function recovered(s){return s.kind==='状态'?s.value===0:s.recovery!==null&&s.value<=s.recovery;}
function active(state,s){return state.events.find(e=>e.signalId===s.id&&e.condition!=='已恢复');}
function evaluate(state,s,time){
 const device=state.devices.find(d=>d.id===s.deviceId);let event=active(state,s);
 if(!device.online||s.quality!=='有效'){if(event)event.condition='状态未知';return;}
 if(event){if(recovered(s)){event.condition='已恢复';event.recoveredAt=time;event.logs.push({at:time,title:'信号恢复',text:`当前值 ${display(s)}`});}else{event.condition='异常中';event.lastTriggeredAt=time;}return;}
 if(!s.enabled||!alarming(s))return;
 state.sequence++;event={id:`EV-${Date.now()}-${state.sequence}`,signalId:s.id,deviceId:s.deviceId,signalName:s.name,deviceName:device.name,location:device.location,alarmCode:s.alarmCode,source:s.source,level:s.code==='ALM2'?'二级':'一级',triggerValue:s.value,unit:s.unit,threshold:s.high,recoveryThreshold:s.recovery,status:'未处理',condition:'异常中',occurredAt:time,lastTriggeredAt:time,recoveredAt:null,startedAt:null,completedAt:null,handler:null,logs:[{at:time,title:'报警触发',text:`${s.name}：${display(s)}`} ]};state.events.unshift(event);
}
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
const api={seed,copy,evaluate,active,update,connect,handle,alarming,recovered,display,parse,crc};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PLCModel=api;
})(typeof globalThis!=='undefined'?globalThis:this);
