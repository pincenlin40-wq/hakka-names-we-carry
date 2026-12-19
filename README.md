# 《客在心底的名字》成果展示網站

2026 年客家委員會「後生行世界客家實習計畫」成果平台：**新加坡客家文化與語言保存之數位典藏研究**（實習期間：2026/08/10 – 2026/08/20）。

## 網站七大頁面

1. **首頁 Home**：大型攝影主視覺、六段式敘事閱讀路徑、計畫簡介、圖文交錯實習精華、精選影像畫廊與全站導覽。
2. **關於計畫 About**：計畫背景、研究動機、四大實習目標、研究方法與團隊分工。
3. **田野紀錄 Fieldwork**：8/11 至 8/19 實習時間軸（支援分類篩選）、七大核心交流機構與 NUS 周邊街訪架構。
4. **人物故事 Stories**：《李榮德專題》六大主題長篇專訪（含文章、影片／照片、逐字稿分頁）與其他受訪者分類名錄。
5. **文化與語言 Culture**：新加坡客家文化與語言六大觀察、可搜尋之台新客語詞彙對照架構與客家音樂專區。
6. **數位典藏 Archive**：整合照片、影片、語音、詞彙與文字報導的多維度即時搜尋與分類系統，含大圖燈箱與影音檢視器。
7. **科技與未來 Technology**：明確區分「已完成之靜態典藏架構」與「尚未開發之六大 AI 客語研究藍圖」，並附本地索引 RAG 概念展示。

## 專案結構

```text
.
├── index.html          # 網站主結構（七大頁面與燈箱）
├── styles/
│   ├── tokens.css      # 色彩、字體、間距設計變數
│   └── main.css        # 雜誌式排版與響應式樣式
├── scripts/
│   └── app.js          # 路由、篩選搜尋、燈箱、多語切換與本地檢索邏輯
├── data/
│   ├── site-data.js    # 所有行程、人物、文化、詞彙與典藏內容資料庫
│   └── i18n.js         # 繁體中文／English／客語預留擴充字典
└── assets/
    ├── images/         # 實習照片（img-01.jpg 至 img-06.jpg 可直接覆蓋替換）
    ├── audio/          # 訪談錄音與客語發音 MP3
    ├── videos/         # 短片檔案（長片建議以 YouTube 嵌入）
    └── docs/           # 報告與文件 PDF
```

## 本地預覽方式

1. **最簡單方式**：直接以瀏覽器開啟根目錄的 `index.html`（因資料採 JS 模組載入，離線雙擊即可完整運行所有篩選與搜尋功能）。
2. **本地伺服器方式**：在 VS Code 使用 Live Server 開啟，或執行 `python3 -m http.server 8080` 後瀏覽 `http://localhost:8080`。

## 後續如何陸續放入素材

1. **替換或新增照片**：將壓縮後的照片放進 `assets/images/`，覆蓋 `img-01.jpg` 至 `img-06.jpg`，或於 `data/site-data.js` 新增條目指向新檔名。
2. **補入訪談影片與逐字稿**：編輯 `data/site-data.js` 中的 `featuredStory.videoUrl`、`featuredStory.transcriptSlots` 或 `archiveItems`。
3. **新增詞彙與行程**：直接於 `data/site-data.js` 的 `timeline` 與 `lexicon` 陣列中新增物件即可，不需修改 HTML。

## 部署至 GitHub Pages 步驟

1. 在專案根目錄初始化 Git 並推送至 GitHub Public Repository：
   ```bash
   git init
   git add .
   git commit -m "Initial release: The Hakka Names We Carry"
   git branch -M main
   git remote add origin https://github.com/<你的帳號>/<儲存庫名稱>.git
   git push -u origin main
   ```
2. 前往 GitHub 儲存庫的 **Settings** -> **Pages**。
3. 將 **Build and deployment / Source** 設為 `Deploy from a branch`，分支選擇 `main`、目錄選擇 `/ (root)`，點擊 **Save**。
4. 等待約 1 至 2 分鐘即可透過 `https://<你的帳號>.github.io/<儲存庫名稱>/` 公開瀏覽。
