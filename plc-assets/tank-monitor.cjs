module.exports=function tankMonitor(model,app){
 const seed=`function seed(){
 const defs=[['液位','mm','分配流槽入口（主流槽）液位高度',218],['压力','MPa','铸造机结晶器进水压力',.42],['流量','Nm³/Hr','铸造机结晶器进水水流量',82.5],['压力','MPa','铸造机应急水压力',.32],['温度','℃','铸井排水（回水）温度与冷却水进水温度的差值',8.2],['温度','℃','铸造机铸造铝液（盘前）温度',705],['速度','mm/min','铸造机铸造速度',65],['温度','℃','铸造机铸井排水（回水）温度',62],['温度','℃','铸造机冷却水进水温度',28],['流量偏差值','Nm³/Hr','水流量偏差值',6.2],['长度','mm','铸造长度',3280],['液位','mm','浇铸炉（保温炉）出口流槽液位',265],['液位变化值','mm/s','浇铸炉铝液出口液位变化值（突降）',.3],['液位变化值','mm/s','分配流槽（或模盘）入口液位变化值（突降）',.2]];
 const devices=['S801','S802'].map((id,index)=>({id,name:id,imei:index===0?'20261112142908332575':'20261112142959930530',equipmentCode:index===0?'20261112142908332575':'20261112142959930530',type:'PLC工业控制设备',area:'铸造区域',location:index===0?'C区 / 1层 / 厂区冷媒站':'未录入',owner:'值班员（演示）',online:true,lastSeen:stamp(),mac:'02:11:22:33:44:0'+(index+1)}));
 const limits={1:[200,230,300],2:[null,null,.55],4:[null,null,.25],8:[85,85,85],9:[45,45,45],12:[280,290,300],15:[null,null,300],16:[200,230],18:[null,null,null,null,.2],22:[85,85,85],23:[45,45,45],24:[20,30,30],26:[280,290,300],29:[null,null,3,2.2,2.2],30:[null,null,3,2.2,2.2]};
 const signals=[];devices.forEach((device,index)=>{const rows=[...defs,['液位','m','供水水池水箱（高位水池、应急水池、应急水箱）液位高度',2.65]];rows.forEach((row,offset)=>{const address=offset===14?29+index:index*14+offset+1,raw=limits[address]||[],thresholds={high:raw[0]??null,highHigh:raw[1]??null,highHighHigh:raw[2]??null,low:raw[3]??null,lowLow:raw[4]??null,lowLowLow:raw[5]??null};const highs=[thresholds.high,thresholds.highHigh,thresholds.highHighHigh].filter(value=>value!==null),lows=[thresholds.low,thresholds.lowLow,thresholds.lowLowLow].filter(value=>value!==null);signals.push({id:device.id+'-PT-'+address,deviceId:device.id,code:'PT-'+address,name:(index+1)+'#'+row[2],project:row[0],unit:row[1],unitCode:row[0]==='温度'?1:row[0]==='压力'?5:row[1]==='mm'?7:row[1]==='m'?6:8,address,value:address===1?245:address===4?.22:row[3],dot:row[1]==='mm'?0:2,thresholds,high:highs.length?Math.min(...highs):null,low:lows.length?Math.max(...lows):null,recovery:highs.length?Math.min(...highs):null,lowRecovery:lows.length?Math.max(...lows):null,kind:'数值',source:'平台规则',enabled:true,quality:'有效',updatedAt:stamp()});});});const state={version:3,devices,signals,events:[],sequence:0};signals.forEach(signal=>evaluate(state,signal,stamp()));return state;
 }
`;
 model=model.replace(/function seed\(\)\{[\s\S]*?\nfunction alarming/,seed+'function alarming');
 const engine=`function pointThresholds(state,s){return state.monitorDeviceConfigs?.[s.deviceId]?.points.find(point=>point.sourceSignalId===s.id)?.thresholds||s.thresholds||{};}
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
`;
 model=model.replace(/function alarming\(s\)\{[\s\S]*?function display\(s\)/,engine+'function display(s)').replace('const api={seed,','const api={band,pointThresholds,clearUnconfiguredWarnings,seed,');
 app=app.replace('const state=reactive(initial)', 'M.clearUnconfiguredWarnings(initial);const state=reactive(initial)')
   .replace('updatedAt:new Date().toISOString()};});if(success){monitorConfigOpen.value=false;', 'updatedAt:new Date().toISOString()};M.clearUnconfiguredWarnings(state,monitorConfigId.value);});if(success){monitorConfigOpen.value=false;');
 app=app.replace("STORAGE='laibing-plc-single-v2'","STORAGE='laibing-plc-tanks-v3'").replace('saved.version===2','saved.version===3').replace('saved.signals.length===40','saved.signals.length===30').replace('saved.devices.length===4','saved.devices.length===2');
 app=app.replace("deviceSignals(id).filter(signal=>['P','TEMP','MM'].includes(signal.code))",'deviceSignals(id)').replace("name:metricName(signal),code:signal.code,project:signal.code==='P'?'压力':signal.code==='TEMP'?'温度':'液位'",'name:signal.name,code:signal.code,project:signal.project').replace('thresholds:{low:signal.low,lowLow:null,lowLowLow:null,high:signal.high,highHigh:null,highHighHigh:null}','thresholds:M.copy(signal.thresholds)').replace('value<=ordered[index-1]','value<ordered[index-1]').replaceAll('下下下限＜下下限＜下限＜上限＜上上限＜上上上限','下下下限≤下下限≤下限≤上限≤上上限≤上上上限');
 const logic=`const tankPointOpen=ref(false),tankPointId=ref(null),tankReportValue=ref(null),tankPointError=ref('');const tankSelectedPoint=computed(()=>getSignal(tankPointId.value));const tankWarnings=device=>deviceSignals(device.id).filter(signal=>!!M.active(state,signal));function openTankPoint(signal){tankPointId.value=signal.id;tankReportValue.value=signal.value;tankPointError.value='';tankPointOpen.value=true;}function reportTankPoint(){const signal=tankSelectedPoint.value;if(!signal||tankReportValue.value===null||typeof tankReportValue.value!=='number'||!Number.isFinite(tankReportValue.value)){tankPointError.value='请输入有效数值';return false;}const success=mutate(()=>M.update(state,signal.id,tankReportValue.value));if(success){addHistory(signal);clock.value=Date.now();tankPointError.value='';notify('演示读数已更新');}else tankPointError.value=error.value;return success;}const tankBandRows=signal=>orderedThresholdBands.map(item=>({...item,value:M.pointThresholds(state,signal)[item.key]}));`;
 const selection=`const currentTankId=ref(state.devices[0].id);const currentTank=computed(()=>state.devices.find(device=>device.id===currentTankId.value)||state.devices[0]);
 `;
 const meters=`
 const recordPeriod=ref('week');
 const recordPeriods=[{key:'week',label:'近一周'},{key:'month',label:'近一月'},{key:'halfYear',label:'近半年'}];
 const visibleRecords=computed(()=>{
   const end=clock.value, start=new Date(end);
   if(recordPeriod.value==='week')start.setDate(start.getDate()-7);
   else{
     const day=start.getDate();
     start.setDate(1);
     start.setMonth(start.getMonth()-(recordPeriod.value==='month'?1:6));
     const lastDay=new Date(start.getFullYear(),start.getMonth()+1,0).getDate();
     start.setDate(Math.min(day,lastDay));
   }
   return selectedHistory.value.filter(event=>{
     const occurred=Date.parse(event.occurredAt);
     return occurred>=start.getTime()&&occurred<=end;
   });
 });
 const configuredBands=signal=>tankBandRows(signal).filter(band=>Number.isFinite(band.value));
 function pointMeter(signal){
   const bands=configuredBands(signal);
   if(!bands.length)return null;
   const values=bands.map(band=>band.value);
   const low=Math.min(0,...values), high=Math.max(0,...values);
   const margin=(high-low||1)*0.12;
   const min=low<0?low-margin:low, max=high+margin;
   const position=value=>Math.max(0,Math.min(100,100*(value-min)/(max-min)));
   const marks=Array.from(new Set(values)).map(value=>({value,at:position(value),label:bands.filter(b=>b.value===value).map(b=>b.name).join(' / ')+' '+value+' '+signal.unit}));
   return {fill:position(signal.value),marks};
 }
 function warningCaption(signal,event){
   const name=event.currentBand||event.alarmCode.replace(/预警$/,'');
   const original=event.alarmCode===name+'预警';
   const limit=event.currentThreshold??(original?event.threshold:tankBandRows(signal).find(band=>band.name===name)?.value);
   return name+' · 阈值 '+(Number.isFinite(limit)?limit+' '+signal.unit:'未记录');
 }
 const tankReadings=computed(()=>deviceSignals(currentTank.value.id).map(signal=>{
   const event=M.active(state,signal);
   return {signal,meter:pointMeter(signal),warning:!!event,trigger:event?warningCaption(signal,event):''};
 }).sort((a,b)=>Number(b.warning)-Number(a.warning)||a.signal.address-b.signal.address));
 `;
 app=app.replace('return {monitorDeviceInput,',selection+logic+meters+'return {recordPeriod,recordPeriods,visibleRecords,configuredBands,tankReadings,currentTankId,currentTank,M,tankPointOpen,tankSelectedPoint,tankReportValue,tankPointError,tankWarnings,openTankPoint,reportTankPoint,tankBandRows,monitorDeviceInput,');
 const recordSection=`<section v-if="drawerKind==='device'&&detailType==='records'" class="tank-records">
  <div class="tank-records-head"><strong aria-live="polite">异常：{{visibleRecords.length}}</strong>
   <n-button-group aria-label="异常记录时间范围"><n-button v-for="period in recordPeriods" :key="period.key" size="small"
    :type="recordPeriod===period.key?'primary':'default'" :ghost="recordPeriod===period.key"
    :aria-pressed="recordPeriod===period.key" @click="recordPeriod=period.key">{{period.label}}</n-button></n-button-group>
  </div>
  <ol v-if="visibleRecords.length" class="tank-record-list">
   <li v-for="event in visibleRecords" :key="event.id">
    <div>预警时间： <time :datetime="event.occurredAt">{{fmt(event.occurredAt)}}</time></div>
    <div>异常描述： <button type="button" @click="open('event',event.id)" title="查看事件详情">{{event.signalName}} · {{event.alarmCode}}</button></div>
   </li>
  </ol><prod-empty-state v-else text="该时段暂无异常记录" hint="可切换时间范围查看"/>
 </section>`;
 const sharedRecords='<section class="drawer-section" v-if="drawerKind!==\'event\'&&(drawerKind!==\'device\'||detailType===\'records\')">';
 if(!app.includes(sharedRecords))throw Error('Missing device event history section');
 app=app.replace(sharedRecords,recordSection+'<section class="drawer-section" v-if="drawerKind===\'signal\'">');
 const start=app.indexOf('<template v-if="page!==\'settings\'&&page!==\'monitorConfig\'">'),end=app.indexOf('<section v-if="page===\'settings\'"',start);
 if(start<0||end<0)throw Error('Missing device page boundaries');
 const equipmentArt=require('node:fs').readFileSync(require('node:path').join(__dirname,'industrial-control-system.webp')).toString('base64');
 const page=`<section v-if="page==='devices'" class="tank-monitor-page">
  <div class="page-head"><h1>设备监测</h1></div>
  <div class="tank-workbench">
   <aside class="tank-picker" aria-label="罐体列表">
    <button v-for="device in state.devices" :key="device.id" class="tank-selector" type="button"
      :aria-pressed="device.id===currentTankId" aria-controls="tank-active-readings" @click="currentTankId=device.id">
     <span class="tank-caption-title"><strong>{{device.name}}</strong>
      <span class="pill" :class="tankWarnings(device).length?'orange':'green'">{{tankWarnings(device).length?'预警 '+tankWarnings(device).length+' 个':deviceStatus(device)}}</span>
     </span>
     <img class="tank-system-art" src="data:image/webp;base64,${equipmentArt}" alt="PLC 控制器与导轨上的三个输入输出模块">
     <span class="tank-code-label">设备编码</span><span class="tank-code">{{device.equipmentCode}}</span>
     <span class="tank-card-foot"><span class="tank-connection" :class="{offline:!device.online}">{{device.online?'在线':'离线'}}</span>
      <span>{{deviceSignals(device.id).length}} 个测点</span>
     </span>
    </button>
   </aside>
   <article class="tank-readings" id="tank-active-readings" :key="currentTank.id" :aria-label="currentTank.name+' 实时测点数据'">
    <header class="tank-reading-head">
     <div><h2><strong>{{currentTank.name}}</strong> 实时测点数据</h2><div class="tank-reading-meta"><span>来宾广投新材料</span><span>最近更新 {{timeOnly(currentTank.lastSeen)}}</span></div></div>
     <n-button class="row-action" @click="open('device',currentTank.id)">查看详情</n-button>
    </header>
    <div class="tank-meter-grid" aria-label="测点读数列表">
     <button v-for="row in tankReadings" :key="row.signal.id" type="button" class="tank-meter-card" :class="{warning:row.warning}" @click="openTankPoint(row.signal)">
      <span class="tank-point-name">{{row.signal.name}}</span>
      <span class="tank-meter-value"><strong>{{row.signal.value.toFixed(row.signal.dot)}}</strong><small>{{row.signal.unit}}</small></span>
      <span class="tank-monitor-project">{{row.signal.project}}</span>
      <span v-if="row.meter" class="tank-meter-track" aria-hidden="true">
       <i class="tank-meter-fill" :style="{width:row.meter.fill+'%'}"></i>
       <i v-for="mark in row.meter.marks" :key="mark.value" class="tank-meter-tick" :title="mark.label" :style="{left:mark.at+'%'}"></i>
      </span>
      <span v-if="row.warning" class="tank-limit-label"><b>触发{{row.trigger}}</b></span>
      <span v-else-if="row.signal.quality!=='有效'" class="tank-limit-label">数据过期</span>
     </button>
    </div>
    <div class="tank-reading-foot">共 {{deviceSignals(currentTank.id).length}} 个测点</div>
   </article>
  </div></section>`;
 app=app.slice(0,start)+page+app.slice(end);
 app=app.replace('<td>[ {{signal.low}}, {{signal.high}} ] {{signal.unit}}</td>',
   '<td>{{configuredBands(signal).map(b=>b.name+" "+b.value+" "+signal.unit).join(" / ")||"—"}}</td>')
   .replace('const values=samples.map(point=>point.value),low=Math.min(signal.low,...values),high=Math.max(signal.high,...values)',
     'const limits=[...new Set(configuredBands(signal).map(b=>b.value))];const values=[signal.value,...samples.map(point=>point.value),...limits],low=Math.min(...values),high=Math.max(...values)')
   .replace('lowY:y(signal.low),highY:y(signal.high)', 'limitYs:limits.map(y)')
   .replace(`<path :d="'M54 '+graph.lowY+'H564M54 '+graph.highY+'H564'"`, `<path v-for="limitY in graph.limitYs" :key="limitY" :d="'M54 '+limitY+'H564'"`);

 app=app.replace("{'compact-device-panel':page==='devices'}","{'tank-monitor-panel':page==='devices'}");
 app=app.replace("const deviceStatus=d=>deviceSignals(d.id).some(s=>M.active(state,s))?'隐患':'正常监视';", "const deviceStatus=d=>deviceSignals(d.id).some(s=>M.active(state,s))?'预警':'正常监测';");
 app=app.replace("deviceStatus(device)==='隐患'?'隐患':'正常监测'", "deviceStatus(device)==='预警'?'预警':'正常监测'");
 app=app.replace("detailMonitorState.value==='隐患'?selectedHistory.value.filter", "['预警','隐患'].includes(detailMonitorState.value)?selectedHistory.value.filter");
 app=app.replace("detailMonitorState==='正常监视'?'normal-text':'hazard-text'", "['正常监视','正常监测'].includes(detailMonitorState)?'normal-text':'hazard-text'");
 const modal=`<n-modal v-model:show="tankPointOpen" preset="card" title="测点详情" style="width:620px" :bordered="false"><div v-if="tankSelectedPoint" class="tank-point-modal"><h3>{{tankSelectedPoint.name}}</h3><div class="aux muted">{{tankSelectedPoint.deviceId}} · 测点地址 {{tankSelectedPoint.address}} · {{tankSelectedPoint.project}}</div><div class="tank-detail-reading"><strong>{{showValue(tankSelectedPoint)}}</strong><span class="pill" :class="M.active(state,tankSelectedPoint)?'orange':'green'">{{M.active(state,tankSelectedPoint)?'预警':'正常监测'}}</span></div><table v-if="configuredBands(tankSelectedPoint).length" class="data-table"><thead><tr><th>档位</th><th>平台阈值（{{tankSelectedPoint.unit}}）</th></tr></thead><tbody><tr v-for="band in tankBandRows(tankSelectedPoint)" :key="band.key"><td>{{band.name}}</td><td>{{band.value??'未配置'}}</td></tr></tbody></table><div class="tank-report-area"><label>演示上报值（{{tankSelectedPoint.unit}}）</label><n-input-number v-model:value="tankReportValue" :precision="4"/><n-button class="primary-btn" @click="reportTankPoint">上报演示值</n-button></div><p class="feedback" v-if="tankPointError">{{tankPointError}}</p><div class="threshold-footer"><n-button @click="tankPointOpen=false">关闭</n-button></div></div></n-modal>`;
 app=app.replace('<n-modal v-model:show="thresholdOpen"',modal+'<n-modal v-model:show="thresholdOpen"');
 return {model,app};
};
module.exports.styles=`
.device-live-panel .readings-table table{table-layout:fixed;width:100%;min-width:460px;white-space:normal}
.device-live-panel .readings-table th:first-child{width:36%}.device-live-panel .readings-table th:nth-child(2){width:16%}.device-live-panel .readings-table th:nth-child(3){width:20%}
.device-live-panel .readings-table td:first-child,.device-live-panel .readings-table td:last-child{text-align:left;overflow-wrap:anywhere}
.tank-records-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.tank-records-head strong{color:#e43d3d;font-weight:600}
.tank-record-list{list-style:none;margin:16px 0 0;padding:0 0 0 6px;color:var(--ink)}
.tank-record-list li{position:relative;padding:0 0 18px 24px;line-height:1.65}
.tank-record-list li:not(:last-child)::before{content:'';position:absolute;left:4px;top:10px;bottom:-10px;width:2px;background:var(--line)}
.tank-record-list li::after{content:'';position:absolute;left:0;top:6px;width:8px;height:8px;border:2px solid #ac48ae;border-radius:50%;background:white;box-sizing:content-box}
.tank-record-list li>div+div{margin-top:4px}.tank-record-list button{border:0;background:transparent;font:inherit;color:inherit;text-align:left;padding:0;vertical-align:top;max-width:100%;overflow-wrap:anywhere}.tank-record-list button:hover,.tank-record-list button:focus-visible{color:var(--primary);text-decoration:underline}
.tank-monitor-page{display:flex;flex-direction:column;gap:16px;min-height:0;height:100%}
.tank-workbench{display:grid;grid-template-columns:clamp(208px,20%,265px) minmax(0,1fr);align-items:stretch;gap:16px;min-height:0;flex:1}
.tank-picker{min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:12px}
.tank-reading-head,.tank-card-foot{display:flex;align-items:center;gap:10px}
.tank-reading-head{justify-content:space-between}.tank-readings{border:1px solid var(--line);border-radius:8px;background:#fff}
.tank-reading-head strong{font:500 22px/1.25 var(--prod-metric-num-font);color:var(--deep)}
.tank-selector{flex:none;display:block;width:100%;padding:12px;text-align:left;border:1px solid var(--line);border-radius:8px;background:var(--prod-surface-card-surface);color:var(--ink)}
.tank-selector:hover,.tank-selector[aria-pressed=true]{border-color:var(--primary)}.tank-selector[aria-pressed=true]{box-shadow:inset 3px 0 var(--primary);background:linear-gradient(145deg,#fff,#eef6ff)}.tank-selector:focus-visible{outline-offset:-3px}
.tank-system-art{display:block;width:100%;height:auto;aspect-ratio:2.4;object-fit:contain;margin:8px 0;border-radius:6px}
.tank-code-label,.tank-code{display:block}.tank-code-label{font-size:12px;color:var(--muted);margin:0 0 1px}.tank-code{letter-spacing:.3px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.tank-card-foot{margin-top:7px;border-top:1px solid var(--row);padding-top:6px;gap:12px;font-size:12px;color:var(--muted);flex-wrap:wrap}
.tank-connection{color:var(--green)}.tank-connection:before{content:'';display:inline-block;width:6px;height:6px;border-radius:50%;background:currentColor;vertical-align:middle;margin-right:5px}.tank-connection.offline{color:var(--muted)}.tank-alert-count{color:var(--orange)}
.tank-readings{display:flex;flex-direction:column;min-height:0;min-width:0;overflow:hidden;container-type:inline-size}
.tank-reading-head{padding:16px 18px;flex:none}.tank-reading-head h2{display:flex;align-items:baseline;gap:10px}
.tank-reading-meta{display:flex;gap:14px;flex-wrap:wrap;color:var(--muted);font-size:12px;margin-top:5px}
.tank-caption-title{display:flex;align-items:center;justify-content:space-between;gap:8px}.tank-caption-title strong{font:500 20px var(--prod-metric-num-font);color:var(--deep)}
.tank-meter-grid{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;grid-auto-rows:max-content;align-content:start;padding:4px 12px 10px}
@container (max-width:615px){.tank-meter-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@container (max-width:385px){.tank-meter-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@container (max-width:240px){.tank-meter-grid{grid-template-columns:minmax(0,1fr)}}
.tank-meter-card{min-width:0;display:grid;grid-row:span 5;grid-template-rows:subgrid;gap:5px;text-align:left;padding:10px;border:1px solid var(--line);background:var(--prod-surface-card-surface);border-radius:8px;color:var(--ink)}
.tank-meter-card:hover,.tank-meter-card:focus-visible{border-color:var(--primary)}.tank-meter-card.warning{background:linear-gradient(140deg,#fff,#fff3d9);border-color:color-mix(in srgb,var(--orange) 52%,white)}
.tank-point-name{line-height:1.4;min-height:2.8em;font-size:14px;color:var(--deep);overflow-wrap:anywhere}
.tank-meter-value{grid-row:2;display:flex;align-items:baseline;flex-wrap:wrap;gap:0 4px;color:var(--deep)}.tank-meter-value strong{font:500 23px/1.15 var(--prod-metric-num-font);font-variant-numeric:tabular-nums}.tank-meter-value small,.tank-limit-label{font-size:12px;line-height:1.35;color:var(--muted)}.tank-monitor-project{grid-row:3;font-size:12px;line-height:1.25;color:var(--ink)}.tank-limit-label{grid-row:5}.tank-limit-label b{font-weight:600}
.tank-meter-track{display:block;position:relative;height:6px;border-radius:3px;margin:6px 0 2px;background:#e7eef8}.tank-meter-fill{position:absolute;inset:0 auto 0 0;border-radius:3px;background:var(--primary)}.tank-meter-tick{position:absolute;top:-2px;width:2px;height:10px;background:var(--head);transform:translateX(-50%)}
.tank-meter-card.warning .tank-meter-fill{background:var(--orange)}.tank-meter-card.warning .tank-meter-value strong,.tank-meter-card.warning .tank-limit-label{color:var(--orange)}
.tank-reading-foot{padding:8px 16px;text-align:right;font-size:12px;color:var(--muted)}
@media(min-width:1000px) and (max-height:800px){
 .tank-reading-head{padding:8px 12px}.tank-reading-foot{padding:3px 12px}
 .tank-meter-grid{gap:6px;padding:2px 10px 6px}
 .tank-meter-card{padding:7px;gap:3px}
 .tank-point-name{font-size:14px;line-height:1.25;min-height:2.5em}
 .tank-meter-value strong{font-size:21px}.tank-meter-track{height:5px;margin:2px 0}
}
@media(min-width:1000px) and (max-height:740px){
 .tank-reading-head>div{display:flex;align-items:baseline;gap:14px;flex-wrap:wrap}
 .tank-reading-meta{margin-top:0}
 .tank-meter-card{padding:5px 8px;gap:2px}
 .tank-meter-track{margin:1px 0}
}
@media(max-width:900px){.tank-workbench{grid-template-columns:clamp(215px,32%,270px) minmax(0,1fr);gap:10px}}
@media(max-width:720px){.tank-workbench{display:flex;flex-direction:column;overflow:auto}.tank-picker{overflow:visible;flex:none}.tank-readings{min-height:340px;flex:1}.tank-reading-head{padding:12px;flex-wrap:wrap}}
.tank-point-modal{display:grid;gap:12px;padding-top:10px}.tank-detail-reading{display:flex;align-items:center;gap:16px;padding:14px;background:#eef6ff;border-radius:8px}.tank-detail-reading strong{font:500 28px var(--prod-metric-num-font)}.tank-report-area{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center}.tank-report-area label{grid-column:1/-1}.tank-point-modal .data-table td{padding:7px 12px}`;
