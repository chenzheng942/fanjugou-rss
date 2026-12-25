# 番番狗 Venera 漫画源

本目录提供 Venera 可导入的番番狗漫画源。

## 导入方式

在 Venera 的「漫画源」页面添加源仓库，使用：

`https://raw.githubusercontent.com/chenzheng942/fanjugou-rss/main/venera/index.json`

也可以直接导入脚本：

`https://raw.githubusercontent.com/chenzheng942/fanjugou-rss/main/venera/fanjugou.js`

## 已实现功能

- 最新漫画、高评分、本周热门
- 漫画分类
- 关键词搜索
- 漫画详情、标签、封面
- 分页加载缩略图
- 正文图片阅读
- 多条 API 线路故障切换

## 技术说明与已知限制

接口结构依据用户提供的 HAR 网络记录及站点前端脚本分析。列表、详情、图片尺寸和图片地址均在记录中出现过。

搜索参数 `q` 是站点前端浏览逻辑使用的查询字段；本次 HAR 没有捕获一次实际搜索请求，因此搜索功能仍需在 Venera 内实测。阅读记录上报接口在 HAR 中返回 429，脚本没有调用该接口，也没有实现收藏、点赞或评论。

脚本使用站点公开页面所调用的 API，不包含用户 Cookie 或登录凭据，也不尝试绕过付费、验证码或访问控制。维咔源请求头中的设备标识用于匹配站点 API 的客户端请求格式。接口域名或图片路径变更时，需要更新脚本。

## 内容提示

该站点可能包含成人内容。请遵守所在地法律、站点规则及作品版权要求，并确保使用者达到当地法定年龄。


## 维咔 VikACG 源

- 脚本：`https://raw.githubusercontent.com/chenzheng942/fanjugou-rss/main/venera/vika.js`
- 索引：`https://raw.githubusercontent.com/chenzheng942/fanjugou-rss/main/venera/index.json`
- 已实现：最近更新列表、中文/日文语言筛选、R18 分级筛选、关键词搜索、漫画详情、章节列表和章节图片阅读。
- 接口依据：用户提供的 HAR 中捕获到的 `getComics`、`getComic`、`getComicPage` 三个接口及其响应结构。
- 版本 1.0.1：修正 `x-device-code` 请求头为 HAR 中实际成功请求使用的值，并在 HTTP 错误时附带响应内容，便于定位后续问题。
- 测试状态：已核对 HAR 中的接口结构并完成脚本静态语法检查；尚未在 Venera 客户端进行真实联网测试。
- 已知限制：HAR 没有捕获带实际关键词的搜索请求，因此搜索参数使用列表请求中已出现的 `search` 字段，仍需在 Venera 客户端实测。语言和分级筛选字段也需实测确认。收藏、点赞、评论和登录功能未实现。
- 隐私：脚本未写入 HAR 中的 Cookie、账号信息或浏览器设备标识；请求使用独立的源端设备标识。
- 内容提示：维咔站点可能包含成人内容。请确认使用者达到所在地法定年龄，并遵守当地法律、站点规则及作品版权要求。
