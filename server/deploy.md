# 部署指南

## 后端部署到 Railway（免费）

1. 注册 https://railway.app （用 GitHub 登录）
2. 将 `server/` 目录推送到 GitHub 仓库
3. 在 Railway 中 New Project → Deploy from GitHub repo
4. 设置 Root Directory 为 `server`
5. Railway 自动检测 Node.js 并部署
6. 部署后会得到一个 URL，如 `https://xxx.up.railway.app`
7. 将这个 URL 的协议改为 `wss://` 作为 WebSocket 地址
   例如：`wss://xxx.up.railway.app`

## 前端部署到 Vercel（免费）

1. 注册 https://vercel.com （用 GitHub 登录）
2. 将整个 `poker-game/` 目录推送到 GitHub
3. 在 Vercel 中 Import Project
4. 无需配置，Vercel 自动检测静态站点
5. 部署后得到 URL，如 `https://xxx.vercel.app`
6. 在代码中将 `serverUrl` 改为你的 Railway 地址

## 本地测试

```bash
# 终端1：启动服务器
cd server
npm install
npm start

# 终端2：打开前端
# 方法A：直接双击 index.html
# 方法B：用任意 HTTP 服务器
python3 -m http.server 3000
```

然后在浏览器中打开，输入服务器地址 `ws://localhost:8080`

## 配置

在 `js/lobby-ui.js` 中，`connectToServer` 方法的 `serverUrl` 默认值可以改为你的生产环境地址：

```javascript
const serverUrl = document.getElementById('server-url').value.trim()
  || 'wss://你的railway地址.up.railway.app';
```

或者用户可以在界面上手动输入服务器地址。
