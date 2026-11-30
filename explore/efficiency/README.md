# 推理效率 · Efficiency

[打开专题](https://chenyueqi2024.github.io/explore/efficiency/) · [返回目录](https://chenyueqi2024.github.io/explore/#efficiency)

四个无需模型下载、无需外部依赖的浏览器实验：Decode 计算与带宽下界、普通多头 KV 的有效载荷账本、分页与完整前缀块共享、确定性贪心投机解码。页面附方法地图、局限、原始论文和四个研究练习。

时间图是显式假设下的容量与性能模型，不是设备实测。KV 公式不适用于 MLA，量化只计算有效载荷，没有模拟质量影响；分页示例不模拟真实分配器；投机实验不实现随机采样修正。

在网站根目录启动任意静态 HTTP 服务，打开 `/explore/efficiency/`。使用 Node.js 20 或更新版本验证计算与序列一致性：

```sh
node --test explore/efficiency/model.test.mjs
```

主要数值假设、公式、论文与误差边界均在页面相应实验旁说明。三个 SVG 是本专题的原创机制示意图。

## 进阶三实验

[KV 合并、动态批次与极低比特表示](https://chenyueqi2024.github.io/explore/efficiency/advanced/)使用独立小模型连接 KeepKV、BATON、iFairy / Fairy2i。明确区分单查询补偿、实际系统调度与完整训练实现。

`node --test explore/efficiency/advanced/model.test.mjs` 验证单步一致与查询变化、调度完成时间和 token 守恒、复数码字恒等式与位宽账本。
