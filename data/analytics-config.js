/* ==========================================================================
   《客在心底的名字》Analytics & Site Deployment Configuration
   對應課程：
   - ch52 GA 介紹與埋設追蹤碼
   - ch62 事件監聽與事件追蹤
   - ch70 Microsoft Clarity 分析（選填）
   ========================================================================== */

window.SITE_ANALYTICS_CONFIG = {
  // 請將下方的 "G-XXXXXXXXXX" 替換為你在 Google Analytics 4 建立的量測 ID
  gaMeasurementId: "G-XXXXXXXXXX",

  // 選填：若要同時啟用 Microsoft Clarity 熱圖分析，請填入專案 ID（例如 "abc123xyz"）
  clarityProjectId: "",

  // 除錯模式：設為 true 時，所有 GA4 事件也會輸出至瀏覽器 Console 方便上課展示驗收
  debugMode: false
};
