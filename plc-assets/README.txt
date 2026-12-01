工业 PLC 监测原型

入口：../工业PLC监测.html；项目首页 index.html 亦提供入口。
三个一级菜单：设备监测、实时监测、事件处理。
使用本地静态资源，可通过现有 prototype-local-server.py 预览。
数据与处理记录仅保存在当前浏览器当前来源的 localStorage 中。
此原型没有连接真实 PLC；演示配置不作为现场点位表、报警阈值或权限依据。

本地依赖：
Vue 3.5.13 (MIT) https://github.com/vuejs/core
Naive UI 2.40.1 (MIT) https://github.com/tusen-ai/naive-ui
资源来源：jsDelivr npm 分发。页面运行不需要访问外部 CDN。

验证：node checks/plc-model.test.cjs
覆盖文档示例帧CRC/定点解析、报警去重、恢复与处理分离、离线与重连、重复报警、旧数据拒绝。
