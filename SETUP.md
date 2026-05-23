# Plant Care PWA 植物养护 — Setup Guide 部署指南

Follow these steps in order. 按顺序操作。

---

## Step 1: Install tools 安装工具

You need Node.js and Git on your computer.
你需要在电脑上安装 Node.js 和 Git。

**Node.js:**
Go to https://nodejs.org → Download LTS version → Install
打开 https://nodejs.org → 下载 LTS 版本 → 安装

**Git:**
Go to https://git-scm.com → Download → Install
打开 https://git-scm.com → 下载 → 安装

**Verify 验证:** Open Terminal (Mac) or Command Prompt (Windows):
```bash
node --version    # Should show v18+ or v20+
npm --version     # Should show 9+
git --version     # Should show 2+
```

---

## Step 2: Get API Keys 获取 API 密钥

### 2a. Notion API Key

1. Go to 打开 https://www.notion.so/my-integrations
2. Click "+ New integration" 点击"+ New integration"
3. Name: `Plant Care` → Submit
4. Copy the "Internal Integration Secret" (starts with `secret_`)
   复制 "Internal Integration Secret"（以 `secret_` 开头）
5. **IMPORTANT 重要:** Go to your Notion "植物养护" page → Click "..." menu → "Connections" → Add your "Plant Care" integration
   去 Notion "植物养护" 页面 → 点 "..." 菜单 → "Connections" → 添加你的 "Plant Care" integration

### 2b. Anthropic (Claude) API Key

1. Go to 打开 https://console.anthropic.com
2. Sign up / Log in 注册或登录
3. Go to "Settings" → "API Keys" → "Create Key"
   进入 "Settings" → "API Keys" → "Create Key"
4. Copy the key (starts with `sk-ant-`)
   复制密钥（以 `sk-ant-` 开头）
5. Add credit: "Settings" → "Billing" → Add $5 (this will last months for your usage)
   充值：$5 足够用好几个月

---

## Step 3: Set up project 设置项目

Open Terminal. Run these commands one by one:
打开终端，逐行运行：

```bash
# Navigate to where you want the project 选择项目位置
cd ~/Desktop

# Copy the project folder (or move it from Claude's outputs)
# 把 plant-care-pwa 文件夹复制到桌面

# Enter the folder 进入文件夹
cd plant-care-pwa

# Install dependencies 安装依赖
npm install

# Create environment file 创建环境变量文件
cp .env.example .env.local
```

Now edit `.env.local` with your API keys:
编辑 `.env.local` 文件，填入你的密钥：

```bash
# Open with any text editor 用任何文本编辑器打开
# Mac:
nano .env.local
# Or use VS Code:
code .env.local
```

Fill in 填入:
```
NOTION_API_KEY=secret_your_actual_key_here
NOTION_PLANTS_DB=25b7cb72-cea1-42dc-87ad-d5001d7ed4fa
NOTION_LOGS_DB=7aa6a4d1-ab12-44a5-b6dc-d181446aaf78
ANTHROPIC_API_KEY=sk-ant-your_actual_key_here
```

Save the file. 保存文件。

---

## Step 4: Test locally 本地测试

```bash
npm run dev
```

Open browser 打开浏览器: http://localhost:3000

You should see the Plant Care app! Try adding a plant.
你应该能看到植物养护app！试试添加一株植物。

Press `Ctrl+C` in Terminal to stop. 按 `Ctrl+C` 停止。

---

## Step 5: Deploy to Vercel 部署到 Vercel

### 5a. Create GitHub repo 创建 GitHub 仓库

1. Go to 打开 https://github.com → Sign up if needed
2. Click "+" → "New repository"
3. Name: `plant-care-pwa` → Private → Create
4. In Terminal 在终端:

```bash
cd ~/Desktop/plant-care-pwa

# Initialize git 初始化 git
git init
echo "node_modules\n.next\n.env.local" > .gitignore
git add .
git commit -m "Initial commit"

# Connect to GitHub 连接 GitHub
git remote add origin https://github.com/YOUR_USERNAME/plant-care-pwa.git
git branch -M main
git push -u origin main
```

### 5b. Deploy on Vercel 在 Vercel 部署

1. Go to 打开 https://vercel.com → Sign up with GitHub
2. Click "Add New..." → "Project"
3. Import your `plant-care-pwa` repo
4. **Environment Variables 环境变量:** Click "Environment Variables" and add:
   - `NOTION_API_KEY` = your secret key
   - `NOTION_PLANTS_DB` = `25b7cb72-cea1-42dc-87ad-d5001d7ed4fa`
   - `NOTION_LOGS_DB` = `7aa6a4d1-ab12-44a5-b6dc-d181446aaf78`
   - `ANTHROPIC_API_KEY` = your Claude API key
5. Click "Deploy" 点击 "Deploy"
6. Wait 1-2 minutes... Done! You'll get a URL like `plant-care-pwa.vercel.app`
   等1-2分钟... 完成！你会得到一个网址

---

## Step 6: Install on phone 安装到手机

### iPhone (Safari):
1. Open your Vercel URL in Safari
   用 Safari 打开你的 Vercel 网址
2. Tap the Share button (↑) at bottom
   点击底部的分享按钮（↑）
3. Scroll down → "Add to Home Screen" → "Add"
   下滑 → "添加到主屏幕" → "添加"
4. Done! It now appears as an app icon on your home screen.
   完成！它现在出现在你的主屏幕上，像一个独立 app。

### Android (Chrome):
1. Open your Vercel URL in Chrome
   用 Chrome 打开你的 Vercel 网址
2. Tap the three dots menu (⋮) → "Add to Home screen"
   点击三点菜单 → "添加到主屏幕"
3. Done! 完成！

---

## Costs 费用

| Service 服务 | Cost 费用 |
|---|---|
| Notion | Free 免费 (Personal plan) |
| Vercel | Free 免费 (Hobby plan) |
| Claude API | ~$0.10-0.50/month 每月约几毛钱 |
| GitHub | Free 免费 (Private repos) |
| **Total 总计** | **~$0.10-0.50/month** |

---

## Troubleshooting 常见问题

**"Cannot read properties" error:**
→ Make sure your Notion integration is connected to the 植物养护 page (Step 2a, point 5)

**"401 Unauthorized" from Notion:**
→ Check your NOTION_API_KEY in .env.local / Vercel environment variables

**Build fails on Vercel:**
→ Run `npm run build` locally first to see errors

**App doesn't load plants:**
→ Check browser console (F12) for error details

---

## Update the app 更新应用

To make changes 修改代码后:
```bash
# Edit files, then: 编辑文件后：
git add .
git commit -m "Update description"
git push
```
Vercel auto-deploys on push. 推送后 Vercel 自动部署。
