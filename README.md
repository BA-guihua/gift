# 礼物规划室

面向《蔚蓝档案》玩家的静态礼物规划器。网页使用简体中文，学生列表包含 SchaleDB 在任一区服标记为已实装的学生。

## GitHub Pages

1. 将压缩包根目录的全部内容提交到公开 GitHub 仓库的 `main` 分支，需保留 `.github/workflows/pages.yml`。
2. 打开仓库的 **Settings → Pages**，将 **Source** 设为 **GitHub Actions**。
3. 在 **Actions → Deploy gift planner** 手动运行工作流，部署完成后即可获取公开网址。之后工作流每天北京时间 04:23 尝试更新 SchaleDB 数据并重新部署。上游请求失败时保留此前成功部署的数据，首次部署可使用随仓库附带的快照。

在本机进入项目目录，运行 `python -m http.server 8000 --directory site`，然后访问 `http://localhost:8000`。可用 Node.js 22 执行 `node scripts/refresh.mjs` 手动更新学生及礼物数据。

## 计算与数据

- 严格按列表优先级处理学生。每位学生先尽量获得最高有效经验。达到上限时选经验溢出最小的组合。同等经验时优先保留后续更多学生可用的礼物，再尽量减少件数。
- 50 级封顶是规划上限。关闭时按 100 级计算，玩家需自行确认学生星级允许的实际好感上限。
- 上传道具截图，点击「识别」后，网页会自动更新成功识别的礼物库存。支持与示例相同布局的截图，首次识别需联网加载 Tesseract.js。
- 学生及礼物来自 [SchaleDB](https://schaledb.com/)，累计等级经验来自 [Joe’s Blue Archive Tools](https://ba.joexyz.online/developers/reference/game-data/list-bond-ranks)。


