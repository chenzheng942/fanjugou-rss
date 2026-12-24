# 番番狗网站 RSS 监控
监控目标：https://ios.fanjugou1224.top/

GitHub Actions 计划每 15 分钟运行一次，使用 Playwright 执行 JavaScript，最多扫描 60 个站内页面、深度 2，并将链接新增/移除/改名记录写入 RSS 2.0。

## 订阅
直接将下面地址添加到 RSS 阅读器：

https://raw.githubusercontent.com/chenzheng942/fanjugou-rss/main/docs/rss.xml

Actions 会自动生成并提交 RSS 文件，不需要启用 GitHub Pages。可在 Actions → Update website RSS → Run workflow 手动触发检查。

注意：定时任务可能延迟；首次运行以当前页面为基线；网站登录墙、验证码、反爬或未公开接口内容无法保证抓取。页面暂时访问失败不代表删除。请遵守目标网站条款。
