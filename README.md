# 多人連線網頁版台灣麻將（16張）

採用前後端分離架構（正式環境可由單一 Node.js 伺服器同時託管靜態前端與 Socket.io）的繁體中文台灣 16 張麻將網頁遊戲：
- **前端 (`client/`)**：Vite + React + TypeScript + Tailwind CSS（桌機與手機直向雙排手牌自適應）
- **後端 (`server/`)**：Node.js + Express + Socket.io + TypeScript（144 張發牌防作弊、吃碰槓胡／搶槓胡、報聽鎖牌自動摸打、搬風抓位、東南西北四風圈、5000 元底金算台、房長請離、三難度不作弊電腦 AI 與垃圾話聊天）
- **即時語音**：WebRTC Mesh P2P 雙向語音通話（含 Web Audio API 講話綠框）

---

## 本機開發啟動

### 1. 安裝相依套件（Windows PowerShell）
```powershell
npm.cmd run install:all
```

### 2. 啟動前後端開發伺服器
```powershell
npm.cmd run dev
```
- 後端伺服器：`http://localhost:3000`（健康檢查：`http://localhost:3000/api/health`）
- 前端網址（內建本機 HTTPS，支援區網手機開啟語音）：`https://localhost:5173`

---

## 部署至 Render（免費版 Web Service）

本專案已設定由後端 `server` 同時託管編譯後的 `client/dist/` 與 Socket.io（共用同一網址與 `process.env.PORT || 3000`）：

1. 在 Render 點選 **New + → Web Service**，連結此 GitHub Repository。
2. 填入以下設定（或直接使用專案內的 `render.yaml` Blueprint）：
   - **Runtime**：`Node`
   - **Build Command**：`npm run build`
   - **Start Command**：`npm start`
   - **Health Check Path**：`/api/health`
   - **Instance Type**：`Free`
3. 部署完成後即可獲得正式 `https://*.onrender.com` 網址，直接分享給朋友即可連線對戰、聊天與開啟 WebRTC 語音！

> **提示**：Render 免費版在無連線約 15 分鐘後會自動休眠，首次喚醒大約需要 30～50 秒。
