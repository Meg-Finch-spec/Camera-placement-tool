# 第三方组件

此项目当前为本地开发与内部使用版本。下表为主要直接依赖的包元数据摘要；精确版本以 package-lock.json 为准，完整许可文本在相应 node_modules 包中。

| 组件 | 用途 | 包声明许可 |
| --- | --- | --- |
| React / React DOM | 编辑器界面 | MIT |
| Vite | 开发与构建 | MIT |
| Lucide React | 图标 | ISC |
| polygon-clipping | 多边形布尔计算 | MIT |
| dxf-parser | DXF 解析 | MIT |
| @mlightcad/libredwg-web / LibreDWG | 本地 DWG 转换与 WASM | GPL-3.0 |
| PDF.js / pdfjs-dist | PDF 导入与渲染 | Apache-2.0 |
| Tesseract.js / tesseract.js-core | OCR | Apache-2.0 |
| @tesseract.js-data/eng | OCR 数据包 | MIT（包元数据） |
| jsPDF / svg2pdf.js | PDF 输出 | MIT |
| fflate | 工程归档 | MIT |
| idb-keyval | 浏览器存储 | Apache-2.0 |

DWG 解析组件带有 GPL-3.0 许可；对外分发或作为商业产品发布前，需根据完整许可确定源码及许可告知安排，或替换为已取得适用授权的 CAD 组件。将模块放进 Worker 本身不会改变其许可。

PDF 使用的本地黑体文件来自用户机器已安装字体；它不是本项目自有字体。`prepare:assets` 只为本机运行复制，`public/fonts` 已从源码版本控制排除；外部分发时应换成有相应许可的中文字体。

CAD 测试样本来源为 LibreDWG 官方仓库的 `test/test-data/example_2000.dwg` 与 `example_2018.dwg`，仅下载到忽略的 `test-results/fixtures` 中用于兼容性验证：

https://github.com/LibreDWG/libredwg/tree/master/test/test-data
