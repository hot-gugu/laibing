module.exports=function menuScope(app){
 app=app.replace(/const menus=\[[^\n]+?\];/, "const menus=[{key:'devices',name:'设备监测',icon:'device'},{key:'monitorConfig',name:'监测设备配置',icon:'device'}];");
 app=app.replace("['devices','signals','events','settings','monitorConfig'].includes", "['devices','monitorConfig'].includes");
 app=app.replace("function goSignals(id){nav('signals');deviceFilter.value=id;}", "function goSignals(id){open('device',id);detailType.value='readings';}");
 app=app.replace("function goEvents(id){nav('events');deviceFilter.value=id;}", "function goEvents(id){open('device',id);detailType.value='records';}");
 return app;
};
