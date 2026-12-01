module.exports=function unitSelect(app){
 const logic=`
 const unitGroups={Pa:['Pa','kPa','MPa'],kPa:['Pa','kPa','MPa'],MPa:['Pa','kPa','MPa'],m:['m','mm'],mm:['m','mm'],'m³/h':['m³/h','L/min'],'L/min':['m³/h','L/min']};
 const unitFactors={Pa:1,kPa:1000,MPa:1000000,m:1,mm:.001,'m³/h':1,'L/min':.06};
 const unitPrecision={Pa:0,kPa:3,MPa:6,m:3,mm:0,'m³/h':3,'L/min':3};
 businessIndicators.forEach(row=>{row.baseUnit=row.unit;row.baseDot=row.dot;row.previousUnit=row.unit;row.monitorProject=state.businessThresholds?.[row.key]?.monitorProject||row.name;});
 const monitorProjectOptions=row=>[...new Set(businessIndicators.filter(item=>item.systemType===row.systemType&&item.deviceType===row.deviceType).map(item=>item.name))].map(value=>({label:value,value}));
 function monitorProjectChanged(row,value){if(!monitorProjectOptions(row).some(option=>option.value===value)){row.monitorProject=row.name;row.error='请选择该设备类型支持的监测项目';return;}row.monitorProject=value;row.error='';}
 const unitOptions=row=>(unitGroups[row.baseUnit]||[row.baseUnit]).map(value=>({label:value,value}));
 function convertUnit(value,from,to){return from===to?value:value*unitFactors[from]/unitFactors[to];}
 function unitChanged(row,next){const previous=row.previousUnit;if(!(unitGroups[row.baseUnit]||[row.baseUnit]).includes(next)){row.unit=previous;return;}row.dot=unitPrecision[next]??row.baseDot;row.low=row.low===null?null:Number(convertUnit(row.low,previous,next).toFixed(row.dot));row.high=row.high===null?null:Number(convertUnit(row.high,previous,next).toFixed(row.dot));row.unit=next;row.previousUnit=next;row.error='';}
 function saveBusinessIndicator(row){
  const valid=typeof row.low==='number'&&typeof row.high==='number'&&Number.isFinite(row.low)&&Number.isFinite(row.high);
  if(!valid){row.error='请填写有效的上下限';return false;}
  const canonical={...row,unit:row.baseUnit,dot:row.baseDot,low:Number(convertUnit(row.low,row.unit,row.baseUnit).toFixed(row.baseDot)),high:Number(convertUnit(row.high,row.unit,row.baseUnit).toFixed(row.baseDot))};
  const success=saveCanonicalBusinessIndicator(canonical);row.error=canonical.error;return success;
 }
 `;
 if(!app.includes('function saveBusinessIndicator(row){'))throw Error('Missing threshold saver');
 app=app.replace('function saveBusinessIndicator(row){','function saveCanonicalBusinessIndicator(row){');
 app=app.replace('return {globalSystemFilter,',logic+'return {monitorProjectOptions,monitorProjectChanged,unitOptions,unitChanged,globalSystemFilter,');
 app=app.replace('state.businessThresholds[row.key]={systemType:', 'state.businessThresholds[row.key]={monitorProject:row.monitorProject||row.name,systemType:');
 app=app.replaceAll('<th>设备编码</th><th>单位</th>', '<th>设备编码</th><th>监测项目</th><th>单位</th>').replaceAll('<td>{{row.deviceCode}}</td><td>{{row.unit}}</td>', '<td>{{row.deviceCode}}</td><td><n-select v-model:value="row.monitorProject" :options="monitorProjectOptions(row)" to="body" :consistent-menu-width="true" @update:value="monitorProjectChanged(row,$event)" class="threshold-project-select"/></td><td>{{row.unit}}</td>');
 app=app.replaceAll('<td>{{row.unit}}</td>','<td><n-select v-model:value="row.unit" :options="unitOptions(row)" to="body" :consistent-menu-width="true" @update:value="unitChanged(row,$event)" class="threshold-unit-select"/></td>');
 app=app.replace('row.baseUnit=row.unit;', "row.deviceOnlyId=state.businessThresholds?.[row.key]?.deviceOnlyId??('PLC-POINT-'+row.code);row.baseUnit=row.unit;");
 app=app.replace('state.businessThresholds[row.key]={monitorProject:', 'state.businessThresholds[row.key]={deviceOnlyId:row.deviceOnlyId,monitorProject:');
 app=app.replaceAll('<th>设备编码</th><th>监测项目</th>', '<th>设备编码</th><th>设备监测点（deviceOnlyId）</th><th>监测项目</th>').replaceAll('<td>{{row.deviceCode}}</td><td><n-select v-model:value="row.monitorProject"', '<td>{{row.deviceCode}}</td><td><n-input v-model:value="row.deviceOnlyId" clearable placeholder="请输入设备监测点" class="threshold-point-input"/></td><td><n-select v-model:value="row.monitorProject"');
 app=app.replace('row.baseUnit=row.unit;', "row.typeId=state.businessThresholds?.[row.key]?.typeId??row.typeId;row.deviceCode=state.businessThresholds?.[row.key]?.deviceCode??row.deviceCode;row.baseUnit=row.unit;");
 app=app.replace('state.businessThresholds[row.key]={deviceOnlyId:', 'state.businessThresholds[row.key]={typeId:row.typeId,deviceCode:row.deviceCode,deviceOnlyId:');
 app=app.replaceAll('<td>{{row.typeId}}</td>', '<td><n-input v-model:value="row.typeId" clearable placeholder="请输入设备类型ID" class="threshold-identifier-input"/></td>').replaceAll('<td>{{row.deviceCode}}</td>', '<td><n-input v-model:value="row.deviceCode" clearable placeholder="请输入设备编码" class="threshold-identifier-input"/></td>');
 app=app.replace('row.baseUnit=row.unit;', "row.typeId=state.businessThresholds?.[row.key]?.typeId??row.typeId;row.deviceCode=state.businessThresholds?.[row.key]?.deviceCode??row.deviceCode;row.baseUnit=row.unit;");
 app=app.replace('state.businessThresholds[row.key]={deviceOnlyId:', 'state.businessThresholds[row.key]={typeId:row.typeId,deviceCode:row.deviceCode,deviceOnlyId:');
 app=app.replaceAll('<td>{{row.typeId}}</td>', '<td><n-input v-model:value="row.typeId" clearable placeholder="请输入设备类型ID" class="threshold-identifier-input"/></td>').replaceAll('<td>{{row.deviceCode}}</td>', '<td><n-input v-model:value="row.deviceCode" clearable placeholder="请输入设备编码" class="threshold-identifier-input"/></td>');
 app=app.replaceAll('<th>设备类型</th><th>设备类型ID</th>', '<th>设备类型ID</th>').replaceAll('<td>{{row.deviceType}}</td><td><n-input v-model:value="row.typeId"', '<td><n-input v-model:value="row.typeId"');
 app=app.replaceAll('<th>设备类型ID</th>', '').replaceAll('<td><n-input v-model:value="row.typeId" clearable placeholder="请输入设备类型ID" class="threshold-identifier-input"/></td>', '');
 app=app.replace('<n-tab name="device">设备监测项配置</n-tab>', '');
 return app;
};
module.exports.styles='.global-threshold-table .threshold-unit-select{width:110px;min-width:100px}.global-threshold-table .threshold-project-select{width:120px;min-width:110px}.global-threshold-table .threshold-point-input{width:190px;min-width:160px}';
