# 番番狗网站 RSS 监控
监控目标：https://ios.fanjugou1224.top/

GitHub Actions 计划每 15 分钟运行一次，使用 Playwright 执行 JavaScript，最多扫描 60 个站内页面、深度 2，并将链接新增/移除/改名记录写入 RSS 2.0。

## 启用
1. 仓库 Settings → Pages → Build and deployment → Source 选择 GitHub Actions。
2. Actions → Update website RSS → Run workflow，手动运行首次检查。
3. Pages 发布后订阅：https://chenzheng942.github.io/fanjugou-rss/rss.xml

注意：定时任务可能延迟；首次运行以当前页面为基线；网站登录墙、验证码、反爬或未公开接口内容无法保证抓取。页面暂时访问失败不代表删除。请遵守目标网站条款。
