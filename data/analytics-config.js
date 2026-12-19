/* ==========================================================================
   《客在心底的名字》Analytics & Site Deployment Configuration
   對應課程：
   - ch52 GA 介紹與埋設追蹤碼
   - ch62 事件監聽與事件追蹤
   - ch70 Microsoft Clarity 分析（選填）
   ========================================================================== */

window.SITE_ANALYTICS_CONFIG = {
  // Google Tag 容器 ID（對應 GA4 設定畫面）
  googleTagId: "GTM-KCPRJW4Q",

  // Google Analytics 4 評估 ID（量測 ID）
  gaMeasurementId: "G-B3C6HEWLPM",

  // 選填：若要同時啟用 Microsoft Clarity 熱圖分析，請填入專案 ID
  clarityProjectId: "",

  // 除錯模式：設為 true 時，所有 GA4 事件也會輸出至瀏覽器 Console
  debugMode: false
};
