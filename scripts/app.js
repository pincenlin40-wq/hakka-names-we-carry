/* ==========================================================================
   《客在心底的名字》Application Controller
   - Hash-based SPA Routing (支援重新整理與瀏覽器上一頁／下一頁)
   - Data-driven Rendering from window.SITE_DATA
   - Multi-dimensional Archive Search & Filters
   - Photo Lightbox, Video/Audio Preview Modal & Story Tabs
   - Honest Local-Index RAG Retrieval Concept Demo
   - Multi-language UI Framework (zh-Hant / en / hak)
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.SITE_DATA;
  const CORPUS = window.HAKKA_CORPUS || [];
  const I18N = window.I18N;
  const VALID_PAGES = ["home", "about", "fieldwork", "stories", "culture", "archive", "technology"];
  const PAGE_TITLES = {
    home: "客在心底的名字｜新加坡客家文化與語言保存之數位典藏研究",
    about: "關於計畫｜客在心底的名字",
    fieldwork: "田野紀錄｜客在心底的名字",
    stories: "人物故事｜客在心底的名字",
    culture: "文化與語言｜客在心底的名字",
    archive: "數位典藏｜客在心底的名字",
    technology: "科技與未來｜客在心底的名字"
  };

  const scrollDepthSent = {};
  let scrollObserver = null;

  function trackEvent(eventName, params) {
    if (window.SiteAnalytics && typeof window.SiteAnalytics.track === "function") {
      window.SiteAnalytics.track(eventName, params);
    }
  }

  const state = {
    currentPage: "home",
    lang: "zh-Hant",
    timelineFilter: "all",
    storyFilter: "all",
    cultureFilter: "all",
    lexiconQuery: "",
    corpusUnit: "all",
    corpusDiff: "all",
    selfTestMasked: false,
    labView: "cards",
    quiz: {
      mode: "sg-from-zh",
      questions: [],
      index: 0,
      score: 0,
      answered: false,
      missed: []
    },
    archive: {
      query: "",
      type: "all",
      location: "all",
      theme: "all"
    }
  };

  /* ------------------------------------------------------------------------
     Utility Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, function (char) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[char];
    });
  }

  function getNestedValue(obj, path) {
    return path.split(".").reduce(function (acc, key) {
      return acc && acc[key] !== undefined ? acc[key] : null;
    }, obj);
  }

  /* ------------------------------------------------------------------------
     Routing & Navigation
     ------------------------------------------------------------------------ */
  function navigateTo(pageId, updateHash) {
    const target = VALID_PAGES.includes(pageId) ? pageId : "home";
    state.currentPage = target;

    document.querySelectorAll(".page-section").forEach(function (sec) {
      sec.classList.toggle("active", sec.id === target);
    });

    document.querySelectorAll("[data-page]").forEach(function (btn) {
      if (btn.classList.contains("nav-item")) {
        btn.classList.toggle("active", btn.dataset.page === target);
      }
    });

    closeMobileDrawer();

    if (updateHash !== false && window.location.hash !== "#" + target) {
      history.pushState(null, "", "#" + target);
    }

    document.title = PAGE_TITLES[target] || PAGE_TITLES.home;
    scrollDepthSent[target] = scrollDepthSent[target] || {};

    trackEvent("page_view", {
      page_title: document.title,
      page_path: window.location.pathname + "#" + target,
      page_section: target
    });

    refreshScrollReveal();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeMobileDrawer() {
    const drawer = document.getElementById("mobileDrawer");
    const toggle = document.getElementById("menuToggle");
    if (drawer && toggle) {
      drawer.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    }
  }

  /* ------------------------------------------------------------------------
     Multi-language Switcher (繁體中文 / English / 客語擴充中)
     ------------------------------------------------------------------------ */
  function applyLanguage(langCode) {
    const dict = I18N[langCode] || I18N["zh-Hant"];
    state.lang = langCode;
    document.documentElement.lang = langCode === "en" ? "en" : "zh-Hant";

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      const value = getNestedValue(dict, el.dataset.i18n);
      if (typeof value === "string") {
        el.textContent = value;
      }
    });

    const banner = document.getElementById("langBanner");
    const bannerText = document.getElementById("langBannerText");
    if (banner && bannerText) {
      if (dict.banner) {
        bannerText.textContent = dict.banner;
        banner.classList.add("visible");
      } else {
        banner.classList.remove("visible");
      }
    }

    renderJourneyStrip(dict.journey);
  }

  function renderJourneyStrip(steps) {
    const container = document.getElementById("journeySteps");
    if (!container || !steps) return;
    container.innerHTML = steps
      .map(function (step) {
        return (
          '<button class="journey-step" type="button" data-page="' +
          escapeHtml(step.page) +
          '">' +
          '<span class="journey-step-num">' +
          escapeHtml(step.num) +
          "</span>" +
          '<span class="journey-step-label">' +
          escapeHtml(step.label) +
          "</span>" +
          '<span class="journey-step-hint">' +
          escapeHtml(step.hint) +
          "</span>" +
          "</button>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     HOME: Curated Photo Mosaic
     ------------------------------------------------------------------------ */
  function renderHomePhotoMosaic() {
    const container = document.getElementById("homePhotoMosaic");
    if (!container) return;

    const photoItems = DATA.archiveItems.filter(function (item) {
      return item.type === "照片";
    });

    const layoutClasses = [
      "mosaic-item--wide",
      "mosaic-item--tall",
      "mosaic-item--third",
      "mosaic-item--third",
      "mosaic-item--third",
      "mosaic-item--wide"
    ];

    container.innerHTML = photoItems
      .slice(0, 5)
      .map(function (item, idx) {
        return (
          '<figure class="mosaic-item ' +
          (layoutClasses[idx] || "mosaic-item--third") +
          '" role="button" tabindex="0" data-open-archive="' +
          escapeHtml(item.id) +
          '">' +
          '<div class="mosaic-thumb">' +
          '<img src="' +
          escapeHtml(item.image) +
          '" alt="' +
          escapeHtml(item.title) +
          '" loading="lazy">' +
          "</div>" +
          '<figcaption class="mosaic-caption">' +
          "<strong>" +
          escapeHtml(item.location) +
          "</strong>" +
          "<span>" +
          escapeHtml(item.date) +
          "</span>" +
          "</figcaption>" +
          "</figure>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     ABOUT: Team Grid
     ------------------------------------------------------------------------ */
  function renderTeam() {
    const container = document.getElementById("teamGrid");
    if (!container) return;
    container.innerHTML = DATA.team
      .map(function (member) {
        return (
          '<div class="team-slot">' +
          '<div class="team-role">' +
          escapeHtml(member.role) +
          "</div>" +
          "<h4>" +
          escapeHtml(member.name) +
          "</h4>" +
          '<p class="muted" style="font-size:var(--text-sm);">' +
          escapeHtml(member.focus) +
          "</p>" +
          "</div>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     FIELDWORK: Timeline, Institutions & Street Interviews
     ------------------------------------------------------------------------ */
  function renderTimeline() {
    const container = document.getElementById("timelineList");
    if (!container) return;

    const list = DATA.timeline.filter(function (item) {
      return state.timelineFilter === "all" || item.category === state.timelineFilter;
    });

    if (list.length === 0) {
      container.innerHTML = '<div class="empty-state">此分類目前尚無行程資料。</div>';
      return;
    }

    container.innerHTML = list
      .map(function (item) {
        const bullets = item.highlights
          .map(function (point) {
            return "<li>" + escapeHtml(point) + "</li>";
          })
          .join("");

        return (
          '<article class="timeline-item">' +
          '<span class="timeline-dot" aria-hidden="true"></span>' +
          '<div class="timeline-head">' +
          '<span class="timeline-date">' +
          escapeHtml(item.date) +
          "</span>" +
          '<span class="badge">' +
          escapeHtml(item.category) +
          "</span>" +
          '<span class="badge badge--pending">' +
          escapeHtml(item.status) +
          "</span>" +
          "</div>" +
          '<div class="timeline-body">' +
          "<div>" +
          "<h3>" +
          escapeHtml(item.title) +
          "</h3>" +
          "<p>" +
          escapeHtml(item.summary) +
          "</p>" +
          '<ul class="culture-points">' +
          bullets +
          "</ul>" +
          "</div>" +
          '<figure class="timeline-thumb" role="button" tabindex="0" data-open-timeline="' +
          escapeHtml(item.id) +
          '">' +
          '<img src="' +
          escapeHtml(item.image) +
          '" alt="' +
          escapeHtml(item.imageCaption) +
          '" loading="lazy">' +
          "<figcaption>" +
          escapeHtml(item.imageCaption) +
          "</figcaption>" +
          "</figure>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderInstitutions() {
    const container = document.getElementById("institutionList");
    if (!container) return;

    container.innerHTML = DATA.institutions
      .map(function (inst) {
        return (
          '<article class="institution-item">' +
          "<div>" +
          '<div class="institution-meta">' +
          '<span class="badge">' +
          escapeHtml(inst.category) +
          "</span>" +
          "<span>" +
          escapeHtml(inst.dates) +
          "</span>" +
          "</div>" +
          '<h3 style="margin-top:10px;margin-bottom:8px;">' +
          escapeHtml(inst.name) +
          "</h3>" +
          (inst.people
            ? '<div style="font-size:var(--text-xs);color:var(--accent-brown);font-weight:600;margin-bottom:8px;">交流對象：' +
              escapeHtml(inst.people) +
              "</div>"
            : "") +
          "<p>" +
          escapeHtml(inst.description) +
          "</p>" +
          "</div>" +
          '<div style="padding-top:12px;border-top:1px solid var(--line-subtle);display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:var(--text-xs);color:var(--ink-muted);">' +
          "<span>交流重點：" +
          escapeHtml(inst.focus) +
          "</span>" +
          '<button class="text-link" type="button" data-open-institution="' +
          escapeHtml(inst.id) +
          '">查看場域紀錄 →</button>' +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderSiteVisits() {
    const container = document.getElementById("siteVisitsGrid");
    if (!container || !DATA.siteVisits) return;

    container.innerHTML = DATA.siteVisits
      .map(function (visit) {
        return (
          '<article class="story-card">' +
          '<div class="story-card-media">' +
          '<img src="' +
          escapeHtml(visit.image) +
          '" alt="' +
          escapeHtml(visit.title) +
          '" loading="lazy">' +
          "</div>" +
          '<div class="story-card-body">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;">' +
          '<span class="badge">' +
          escapeHtml(visit.category) +
          "</span>" +
          '<span class="badge badge--pending">' +
          escapeHtml(visit.status) +
          "</span>" +
          "</div>" +
          "<h3>" +
          escapeHtml(visit.title) +
          "</h3>" +
          '<div class="muted" style="font-size:var(--text-xs);">' +
          escapeHtml(visit.dateNote) +
          "</div>" +
          "<p>" +
          escapeHtml(visit.description) +
          "</p>" +
          "</div>" +
          '<div class="story-card-foot">' +
          '<button class="text-link" type="button" data-open-visit="' +
          escapeHtml(visit.id) +
          '">檢視參觀紀錄 →</button>' +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  function renderStreetInterviews() {
    const intro = document.getElementById("streetInterviewIntro");
    const container = document.getElementById("streetThemes");
    if (!intro || !container) return;

    intro.textContent =
      "執行日期：" +
      DATA.streetInterviews.dates +
      "｜執行場域：" +
      DATA.streetInterviews.location +
      "。 " +
      DATA.streetInterviews.note;

    container.innerHTML = DATA.streetInterviews.themes
      .map(function (theme) {
        return (
          '<div class="street-theme-item">' +
          '<span class="toc-num">' +
          escapeHtml(theme.num) +
          "</span>" +
          "<h4>" +
          escapeHtml(theme.title) +
          "</h4>" +
          "<p>" +
          escapeHtml(theme.detail) +
          "</p>" +
          "</div>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     STORIES: Featured Lee Wing Tuck Profile & Other Profiles
     ------------------------------------------------------------------------ */
  function renderFeaturedStory() {
    const fs = DATA.featuredStory;
    const leadEl = document.getElementById("featuredLead");
    const statusEl = document.getElementById("featuredTranscriptStatus");
    const chaptersEl = document.getElementById("featuredChapters");
    const mediaEl = document.getElementById("featuredMediaContainer");
    const transcriptEl = document.getElementById("featuredTranscriptList");

    if (leadEl) leadEl.textContent = fs.lead;
    if (statusEl) statusEl.textContent = fs.transcriptStatus;

    if (chaptersEl) {
      chaptersEl.innerHTML = fs.chapters
        .map(function (ch) {
          return (
            '<div class="chapter-outline-item">' +
            "<h4><span>" +
            escapeHtml(ch.num) +
            "</span>" +
            escapeHtml(ch.title) +
            "</h4>" +
            "<p>" +
            escapeHtml(ch.summary) +
            "</p>" +
            "</div>"
          );
        })
        .join("");
    }

    if (mediaEl) {
      const audioSampleHtml = fs.audioUrl
        ? '<div class="editorial-note" style="margin-top:14px;">' +
          '<strong>李榮德團長原聲採樣（即點即播）：</strong>' +
          '<div style="margin-top:8px;"><audio class="audio-highlight-player" controls preload="none" src="' +
          escapeHtml(fs.audioUrl) +
          '"></audio></div>' +
          '</div>'
        : "";

      if (fs.videoUrl) {
        const isLocalVideo = fs.videoUrl.endsWith(".mp4") || fs.videoUrl.endsWith(".webm");
        mediaEl.innerHTML =
          '<div class="modal-media">' +
          (isLocalVideo
            ? '<video controls src="' + escapeHtml(fs.videoUrl) + '"></video>'
            : '<iframe src="' +
              escapeHtml(fs.videoUrl) +
              '" title="李榮德訪談影片" allow="autoplay" allowfullscreen></iframe>') +
          "</div>" +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:var(--text-xs);color:var(--ink-muted);">' +
          "<span>" +
          escapeHtml(fs.videoLabel || "李榮德人物專訪影片") +
          "</span>" +
          (fs.videoExternalUrl
            ? '<a class="text-link" href="' +
              escapeHtml(fs.videoExternalUrl) +
              '" target="_blank" rel="noopener noreferrer">於 Google Drive 開啟原檔 ↗</a>'
            : "") +
          "</div>" +
          audioSampleHtml;
      } else {
        mediaEl.innerHTML =
          '<div class="media-slot-box">' +
          "<h4>李榮德訪談影片與現場照片</h4>" +
          "<p>可點選下方查看實拍影像與典藏影片紀錄。</p>" +
          '<div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap;">' +
          '<button class="btn btn--outline btn--sm" type="button" data-open-archive="ARC-PH-003">檢視實拍獨照（IMG-03）</button>' +
          '<button class="btn btn--outline btn--sm" type="button" data-open-archive="ARC-VD-001">查看典藏影片紀錄</button>' +
          "</div>" +
          "</div>" +
          audioSampleHtml;
      }
    }

    if (transcriptEl) {
      transcriptEl.innerHTML = fs.transcriptSlots
        .map(function (slot) {
          return (
            '<div class="transcript-line">' +
            '<span class="transcript-time">' +
            escapeHtml(slot.time) +
            "</span>" +
            "<span>" +
            escapeHtml(slot.topic) +
            "</span>" +
            "</div>"
          );
        })
        .join("");
    }
  }

  function renderOtherStories() {
    const container = document.getElementById("storiesGrid");
    if (!container) return;

    const list = DATA.stories.filter(function (story) {
      return state.storyFilter === "all" || story.category === state.storyFilter;
    });

    if (list.length === 0) {
      container.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">此分類目前尚無其他人物紀錄。</div>';
      return;
    }

    container.innerHTML = list
      .map(function (story) {
        return (
          '<article class="story-card">' +
          '<div class="story-card-media">' +
          '<img src="' +
          escapeHtml(story.image) +
          '" alt="' +
          escapeHtml(story.name) +
          '" loading="lazy">' +
          "</div>" +
          '<div class="story-card-body">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;">' +
          '<span class="badge">' +
          escapeHtml(story.category) +
          "</span>" +
          '<span class="muted" style="font-size:var(--text-xs);">' +
          escapeHtml(story.date) +
          "</span>" +
          "</div>" +
          "<h3>" +
          escapeHtml(story.name) +
          "</h3>" +
          '<div class="muted" style="font-size:var(--text-xs);">' +
          escapeHtml(story.role) +
          " · " +
          escapeHtml(story.location) +
          "</div>" +
          "<p>" +
          escapeHtml(story.summary) +
          "</p>" +
          "</div>" +
          '<div class="story-card-foot">' +
          '<button class="text-link" type="button" data-open-story="' +
          escapeHtml(story.id) +
          '">閱讀人物檔案 →</button>' +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     CULTURE & LANGUAGE: 6 Themes + Searchable Lexicon Table
     ------------------------------------------------------------------------ */
  function renderCultureThemes() {
    const container = document.getElementById("cultureGrid");
    if (!container) return;

    const list = DATA.cultureThemes.filter(function (item) {
      return state.cultureFilter === "all" || item.tag === state.cultureFilter;
    });

    container.innerHTML = list
      .map(function (item) {
        const pointsHtml = item.points
          .map(function (pt) {
            return "<li>" + escapeHtml(pt) + "</li>";
          })
          .join("");
        return (
          '<article class="culture-essay">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
          '<span class="culture-essay-num">' +
          escapeHtml(item.num) +
          "</span>" +
          '<span class="badge">' +
          escapeHtml(item.tag) +
          "</span>" +
          "</div>" +
          "<h3>" +
          escapeHtml(item.title) +
          "</h3>" +
          "<p>" +
          escapeHtml(item.description) +
          "</p>" +
          '<ul class="culture-points">' +
          pointsHtml +
          "</ul>" +
          "</article>"
        );
      })
      .join("");
  }

  function getFilteredCorpus() {
    const q = state.lexiconQuery.trim().toLowerCase();
    return CORPUS.filter(function (row) {
      const matchUnit = state.corpusUnit === "all" || row.unit === state.corpusUnit;
      const matchDiff = state.corpusDiff === "all" || row.diffType === state.corpusDiff;
      if (!matchUnit || !matchDiff) return false;
      if (!q) return true;
      const hay = (
        row.id +
        " " +
        row.mandarin +
        " " +
        row.unit +
        " " +
        row.twWord +
        " " +
        row.twPinyin +
        " " +
        row.sgWord +
        " " +
        row.sgPinyin +
        " " +
        row.analysis +
        " " +
        (row.keywords || []).join(" ")
      ).toLowerCase();
      return hay.includes(q);
    });
  }

  function renderCorpusStats() {
    const strip = document.getElementById("corpusStatsStrip");
    if (!strip || !CORPUS.length) return;
    const lexDiffCount = CORPUS.filter(function (r) {
      return r.diffType === "詞彙與稱謂差異";
    }).length;
    const phonoDiffCount = CORPUS.filter(function (r) {
      return r.diffType === "聲韻與聲調差異";
    }).length;
    const unitCount = new Set(
      CORPUS.map(function (r) {
        return r.unit;
      })
    ).size;

    strip.innerHTML =
      '<div class="corpus-stat"><div class="corpus-stat-val">' +
      CORPUS.length +
      '</div><div class="corpus-stat-label">實地彙整會話詞條</div></div>' +
      '<div class="corpus-stat"><div class="corpus-stat-val">' +
      lexDiffCount +
      '</div><div class="corpus-stat-label">詞彙與稱謂差異組</div></div>' +
      '<div class="corpus-stat"><div class="corpus-stat-val">' +
      phonoDiffCount +
      '</div><div class="corpus-stat-label">聲韻與聲調差異組</div></div>' +
      '<div class="corpus-stat"><div class="corpus-stat-val">' +
      unitCount +
      '</div><div class="corpus-stat-label">教學情境單元</div></div>';
  }

  let activeAudio = null;
  let activeAudioBtn = null;

  function playCorpusAudio(src, btnEl) {
    if (!src) return;
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.currentTime = 0;
      if (activeAudioBtn) {
        activeAudioBtn.classList.remove("playing");
        activeAudioBtn.textContent = activeAudioBtn.dataset.idleLabel || "播放發音";
      }
      if (activeAudioBtn === btnEl) {
        activeAudio = null;
        activeAudioBtn = null;
        return;
      }
    }

    const audio = new Audio(src);
    activeAudio = audio;
    activeAudioBtn = btnEl;
    if (btnEl) {
      btnEl.classList.add("playing");
      btnEl.textContent = "播放中...";
    }

    const resetBtn = function () {
      if (activeAudioBtn === btnEl && btnEl) {
        btnEl.classList.remove("playing");
        btnEl.textContent = btnEl.dataset.idleLabel || "播放發音";
        activeAudio = null;
        activeAudioBtn = null;
      }
    };

    audio.addEventListener("ended", resetBtn);
    audio.addEventListener("error", resetBtn);
    audio.play().catch(resetBtn);
  }

  function renderDialectAudioButton(audioPath, label) {
    if (audioPath) {
      return (
        '<button class="audio-play-btn" type="button" data-play-audio="' +
        escapeHtml(audioPath) +
        '" data-idle-label="' +
        escapeHtml(label) +
        '">' +
        escapeHtml(label) +
        "</button>"
      );
    }
    return '<button class="audio-play-btn" type="button" disabled title="待從實錄影片裁切發音音檔後啟用">待匯入原音</button>';
  }

  function renderCompareCards() {
    const grid = document.getElementById("compareCardsGrid");
    if (!grid) return;
    const list = getFilteredCorpus();

    if (list.length === 0) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1;">查無符合條件的台新客語對照詞條，請調整篩選或搜尋條件。</div>';
      return;
    }

    grid.innerHTML = list
      .map(function (row) {
        const diffBadgeClass = row.diffType === "詞彙與稱謂差異" ? "badge--planned" : "badge--done";
        const maskedClass = state.selfTestMasked ? " dialect-masked" : "";
        return (
          '<article class="compare-card">' +
          '<div class="compare-card-head">' +
          '<div><span class="archive-id">' +
          escapeHtml(row.id) +
          " · " +
          escapeHtml(row.unit) +
          '</span><div class="compare-mandarin">' +
          escapeHtml(row.mandarin) +
          "</div></div>" +
          '<span class="badge ' +
          diffBadgeClass +
          '">' +
          escapeHtml(row.diffType) +
          "</span>" +
          "</div>" +
          '<div class="compare-pair">' +
          '<div class="dialect-box dialect-box--tw">' +
          '<div class="dialect-head-row">' +
          '<div class="dialect-label">台灣四縣腔</div>' +
          renderDialectAudioButton(row.twAudio, "▶ 聽四縣腔") +
          "</div>" +
          '<div class="dialect-word">' +
          escapeHtml(row.twWord) +
          "</div>" +
          '<div class="dialect-pinyin">' +
          escapeHtml(row.twPinyin) +
          "</div>" +
          "</div>" +
          '<div class="dialect-box dialect-box--sg' +
          maskedClass +
          '" data-reveal-box="' +
          escapeHtml(row.id) +
          '" title="點選可單獨顯示或遮蔽">' +
          '<div class="dialect-head-row">' +
          '<div class="dialect-label">新加坡大埔腔' +
          (state.selfTestMasked ? "（點擊揭曉）" : "") +
          "</div>" +
          renderDialectAudioButton(row.sgAudio, "▶ 聽大埔腔") +
          "</div>" +
          '<div class="dialect-word">' +
          escapeHtml(row.sgWord) +
          "</div>" +
          '<div class="dialect-pinyin">' +
          escapeHtml(row.sgPinyin) +
          "</div>" +
          "</div>" +
          "</div>" +
          (row.audioSource
            ? '<div class="audio-source-note">發音出處：' + escapeHtml(row.audioSource) + "</div>"
            : "") +
          '<p class="compare-analysis">' +
          escapeHtml(row.analysis) +
          "</p>" +
          (row.verifyNote
            ? '<div class="compare-verify">' + escapeHtml(row.verifyNote) + "</div>"
            : "") +
          "</article>"
        );
      })
      .join("");
  }

  function renderLexicon() {
    renderCompareCards();
    const tbody = document.getElementById("lexiconTableBody");
    if (!tbody) return;

    const list = getFilteredCorpus();

    if (list.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="6" style="text-align:center;padding:28px;color:var(--ink-muted);">找不到符合「' +
        escapeHtml(state.lexiconQuery) +
        "」的語料紀錄。</td></tr>";
      return;
    }

    tbody.innerHTML = list
      .map(function (row) {
        return (
          "<tr>" +
          '<td class="archive-id">' +
          escapeHtml(row.id) +
          "</td>" +
          '<td class="lexicon-word">' +
          escapeHtml(row.mandarin) +
          "</td>" +
          '<td><span class="badge">' +
          escapeHtml(row.unit) +
          "</span></td>" +
          "<td><strong>" +
          escapeHtml(row.twWord) +
          '</strong><div class="dialect-pinyin">' +
          escapeHtml(row.twPinyin) +
          "</div>" +
          (row.twAudio
            ? '<div style="margin-top:6px;">' + renderDialectAudioButton(row.twAudio, "▶ 聽四縣腔") + "</div>"
            : "") +
          "</td>" +
          "<td><strong>" +
          escapeHtml(row.sgWord) +
          '</strong><div class="dialect-pinyin">' +
          escapeHtml(row.sgPinyin) +
          "</div>" +
          (row.sgAudio
            ? '<div style="margin-top:6px;">' + renderDialectAudioButton(row.sgAudio, "▶ 聽大埔腔") + "</div>"
            : "") +
          "</td>" +
          '<td><span class="badge">' +
          escapeHtml(row.diffType) +
          "</span>" +
          (row.verifyNote
            ? '<div class="compare-verify" style="margin-top:8px;">' + escapeHtml(row.verifyNote) + "</div>"
            : '<div class="muted" style="font-size:var(--text-xs);margin-top:6px;">' +
              escapeHtml(row.analysis) +
              "</div>") +
          "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     CORPUS-DRIVEN ADAPTIVE QUIZ ENGINE (5 randomized questions per round)
     ------------------------------------------------------------------------ */
  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function buildQuizRound() {
    if (CORPUS.length < 4) return;
    const mode = state.quiz.mode;

    let eligible = CORPUS;
    if (mode === "pinyin-match") {
      eligible = CORPUS.filter(function (c) {
        return (
          c.twPinyin &&
          c.sgPinyin &&
          !String(c.twPinyin).startsWith("實錄對照") &&
          !String(c.sgPinyin).startsWith("實錄對照")
        );
      });
    } else if (mode === "audio-sg-meaning") {
      eligible = CORPUS.filter(function (c) {
        return Boolean(c.sgAudio);
      });
    }

    if (eligible.length < 4) eligible = CORPUS;
    const pool = shuffleArray(eligible);
    const selected = pool.slice(0, Math.min(5, pool.length));

    state.quiz.questions = selected.map(function (target) {
      const distractors = shuffleArray(
        eligible.filter(function (c) {
          return c.id !== target.id;
        })
      ).slice(0, 3);
      const options = shuffleArray([target].concat(distractors));

      if (mode === "audio-sg-meaning") {
        return {
          target: target,
          audioPrompt: target.sgAudio,
          label: "真人原音聽力題 · 新加坡大埔腔",
          prompt: "請點選下方按鈕聆聽新加坡大埔腔老師真人原音，選出對應的華語詞義：",
          options: options.map(function (o) {
            return { id: o.id, main: o.mandarin, sub: o.unit };
          })
        };
      }

      if (mode === "sg-from-tw") {
        return {
          target: target,
          label: "台新腔調配對題 · " + target.unit,
          prompt: "台灣四縣腔說「" + target.twWord + "（" + target.twPinyin + "）」，對應的新加坡大埔腔紀錄為何？",
          options: options.map(function (o) {
            return { id: o.id, main: o.sgWord, sub: o.sgPinyin };
          })
        };
      }

      if (mode === "pinyin-match") {
        const askSg = Math.random() >= 0.5;
        return {
          target: target,
          label: "拼音辨識題 · " + (askSg ? "新加坡大埔腔" : "台灣四縣腔"),
          prompt:
            "下列哪一個華文意思對應" +
            (askSg ? "新加坡大埔腔" : "台灣四縣腔") +
            "拼音「" +
            (askSg ? target.sgPinyin : target.twPinyin) +
            "」？",
          options: options.map(function (o) {
            return { id: o.id, main: o.mandarin, sub: o.unit };
          })
        };
      }

      return {
        target: target,
        label: "新加坡大埔腔辨識題 · " + target.unit,
        prompt: "華文「" + target.mandarin + "」在實地整理語料中的新加坡大埔腔紀錄為何？",
        options: options.map(function (o) {
          return { id: o.id, main: o.sgWord, sub: o.sgPinyin };
        })
      };
    });

    state.quiz.index = 0;
    state.quiz.score = 0;
    state.quiz.answered = false;
    state.quiz.missed = [];
    renderQuizStage();
  }

  function renderQuizStage() {
    const stage = document.getElementById("quizStage");
    const fill = document.getElementById("quizProgressFill");
    if (!stage) return;

    const total = state.quiz.questions.length;
    if (!total) {
      stage.innerHTML = '<div class="empty-state">尚未載入測驗語料。</div>';
      return;
    }

    if (state.quiz.index >= total) {
      if (fill) fill.style.width = "100%";
      const missedHtml = state.quiz.missed.length
        ? '<h4 style="margin-top:18px;">錯題重點回顧（' +
          state.quiz.missed.length +
          ' 題）</h4><div class="quiz-summary-list">' +
          state.quiz.missed
            .map(function (m) {
              return (
                '<div class="rag-teaching-card">' +
                '<div class="rag-teaching-head"><strong>' +
                escapeHtml(m.mandarin) +
                '</strong><span class="badge">' +
                escapeHtml(m.diffType) +
                "</span></div>" +
                '<div style="font-size:var(--text-sm);">台灣四縣腔：<strong>' +
                escapeHtml(m.twWord) +
                "</strong>（" +
                escapeHtml(m.twPinyin) +
                "）｜新加坡大埔腔：<strong>" +
                escapeHtml(m.sgWord) +
                "</strong>（" +
                escapeHtml(m.sgPinyin) +
                "）</div>" +
                '<p class="muted" style="font-size:var(--text-xs);margin-top:6px;">' +
                escapeHtml(m.analysis) +
                "</p>" +
                (m.twAudio || m.sgAudio
                  ? '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">' +
                    renderDialectAudioButton(m.twAudio, "▶ 聽四縣腔") +
                    renderDialectAudioButton(m.sgAudio, "▶ 聽大埔腔") +
                    "</div>"
                  : "") +
                "</div>"
              );
            })
            .join("") +
          "</div>"
        : '<div class="editorial-note" style="margin-top:14px;">本回合全數答對！你可以切換其他測驗模式或重新抽題繼續練習。</div>';

      stage.innerHTML =
        '<div class="quiz-prompt-card">' +
        '<span class="eyebrow">ROUND COMPLETE</span>' +
        '<div class="quiz-prompt-q">本回合得分：' +
        state.quiz.score +
        " / " +
        total +
        "</div>" +
        '<p class="muted" style="font-size:var(--text-sm);margin-top:6px;">測驗題目皆直接由 ' +
        CORPUS.length +
        " 筆實地核實語料與 08/19 客語班雙腔調原音動態生成。</p>" +
        "</div>" +
        missedHtml +
        '<div style="margin-top:18px;"><button class="btn btn--primary" type="button" id="quizPlayAgainBtn">再抽 5 題練習</button></div>';
      return;
    }

    if (fill) fill.style.width = Math.round((state.quiz.index / total) * 100) + "%";
    const q = state.quiz.questions[state.quiz.index];

    stage.innerHTML =
      '<div class="quiz-prompt-card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">' +
      '<span class="eyebrow">' +
      escapeHtml(q.label) +
      "</span>" +
      '<span class="muted" style="font-size:var(--text-xs);">第 ' +
      (state.quiz.index + 1) +
      " / " +
      total +
      " 題</span>" +
      "</div>" +
      '<div class="quiz-prompt-q">' +
      escapeHtml(q.prompt) +
      "</div>" +
      (q.audioPrompt
        ? '<div style="margin-top:14px;">' +
          renderDialectAudioButton(q.audioPrompt, "▶ 點擊播放新加坡大埔腔原音") +
          "</div>"
        : "") +
      "</div>" +
      '<div class="quiz-options">' +
      q.options
        .map(function (opt) {
          return (
            '<button class="quiz-option" type="button" data-quiz-choice="' +
            escapeHtml(opt.id) +
            '">' +
            '<div class="quiz-option-main">' +
            escapeHtml(opt.main) +
            "</div>" +
            '<div class="quiz-option-sub">' +
            escapeHtml(opt.sub) +
            "</div>" +
            "</button>"
          );
        })
        .join("") +
      "</div>" +
      '<div id="quizFeedbackSlot"></div>';
  }

  function handleQuizChoice(choiceId) {
    if (state.quiz.answered) return;
    const q = state.quiz.questions[state.quiz.index];
    if (!q) return;
    state.quiz.answered = true;
    const isCorrect = choiceId === q.target.id;

    if (isCorrect) {
      state.quiz.score++;
    } else {
      state.quiz.missed.push(q.target);
    }

    trackEvent("quiz_answer", {
      corpus_id: q.target.id,
      mandarin: q.target.mandarin,
      is_correct: isCorrect,
      quiz_mode: state.quiz.mode
    });

    if (state.quiz.index + 1 === state.quiz.questions.length) {
      trackEvent("quiz_complete", {
        score: state.quiz.score,
        total: state.quiz.questions.length,
        quiz_mode: state.quiz.mode
      });
    }

    document.querySelectorAll("[data-quiz-choice]").forEach(function (btn) {
      btn.disabled = true;
      if (btn.dataset.quizChoice === q.target.id) {
        btn.classList.add("quiz-option--correct");
      } else if (btn.dataset.quizChoice === choiceId && !isCorrect) {
        btn.classList.add("quiz-option--wrong");
      }
    });

    const fb = document.getElementById("quizFeedbackSlot");
    if (fb) {
      fb.innerHTML =
        '<div class="quiz-feedback">' +
        "<strong>" +
        (isCorrect ? "答對了！" : "再對照看看：") +
        "</strong>" +
        " 華文「" +
        escapeHtml(q.target.mandarin) +
        "」：台灣四縣腔為 <strong>" +
        escapeHtml(q.target.twWord) +
        "</strong>（" +
        escapeHtml(q.target.twPinyin) +
        "），新加坡大埔腔為 <strong>" +
        escapeHtml(q.target.sgWord) +
        "</strong>（" +
        escapeHtml(q.target.sgPinyin) +
        "）。" +
        '<div style="margin-top:6px;">' +
        escapeHtml(q.target.analysis) +
        "</div>" +
        (q.target.twAudio || q.target.sgAudio
          ? '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">' +
            renderDialectAudioButton(q.target.twAudio, "▶ 聽四縣腔原音") +
            renderDialectAudioButton(q.target.sgAudio, "▶ 聽大埔腔原音") +
            "</div>"
          : "") +
        (q.target.verifyNote
          ? '<div class="compare-verify" style="margin-top:8px;">' + escapeHtml(q.target.verifyNote) + "</div>"
          : "") +
        '<div style="margin-top:12px;"><button class="btn btn--primary btn--sm" type="button" id="quizNextBtn">' +
        (state.quiz.index + 1 === state.quiz.questions.length ? "查看測驗結果" : "下一題 →") +
        "</button></div>" +
        "</div>";
    }
  }

  /* ------------------------------------------------------------------------
     ARCHIVE: Multi-dimensional Filter, Search & Media Catalogue
     ------------------------------------------------------------------------ */
  function renderArchive() {
    const grid = document.getElementById("archiveGrid");
    const countLabel = document.getElementById("archiveCountLabel");
    if (!grid || !countLabel) return;

    const q = state.archive.query.trim().toLowerCase();
    const filtered = DATA.archiveItems.filter(function (item) {
      const matchType = state.archive.type === "all" || item.type === state.archive.type;
      const matchLocation = state.archive.location === "all" || item.location === state.archive.location;
      const matchTheme = state.archive.theme === "all" || item.theme === state.archive.theme;
      const hay = (
        item.id +
        " " +
        item.title +
        " " +
        item.person +
        " " +
        item.location +
        " " +
        item.theme +
        " " +
        item.summary
      ).toLowerCase();
      const matchQuery = !q || hay.includes(q);
      return matchType && matchLocation && matchTheme && matchQuery;
    });

    countLabel.textContent = "顯示 " + filtered.length + " / " + DATA.archiveItems.length + " 筆典藏資料";

    if (filtered.length === 0) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1;">查無符合目前篩選條件的典藏項目，請嘗試清除篩選條件或更換關鍵字。</div>';
      return;
    }

    grid.innerHTML = filtered
      .map(function (item) {
        const mediaPreview = item.image
          ? '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.title) + '" loading="lazy">'
          : '<div class="archive-thumb-fallback">' +
            '<div class="archive-thumb-code">' +
            escapeHtml(item.id) +
            "</div>" +
            '<div style="font-family:var(--font-serif);font-size:1.1rem;margin-top:6px;">' +
            escapeHtml(item.type) +
            "檔案槽位</div>" +
            '<div style="font-size:var(--text-xs);color:var(--ink-muted);margin-top:4px;">' +
            escapeHtml(item.status) +
            "</div>" +
            "</div>";

        return (
          '<article class="archive-item">' +
          '<div class="archive-thumb" role="button" tabindex="0" data-open-archive="' +
          escapeHtml(item.id) +
          '">' +
          mediaPreview +
          '<span class="archive-type-pill">' +
          escapeHtml(item.type) +
          "</span>" +
          "</div>" +
          '<div class="archive-body">' +
          '<div class="archive-id">' +
          escapeHtml(item.id) +
          " · " +
          escapeHtml(item.date) +
          "</div>" +
          "<h3>" +
          escapeHtml(item.title) +
          "</h3>" +
          "<p>" +
          escapeHtml(item.summary) +
          "</p>" +
          '<div class="archive-meta">' +
          "<span>" +
          escapeHtml(item.location) +
          " · " +
          escapeHtml(item.theme) +
          "</span>" +
          '<button class="text-link" type="button" data-open-archive="' +
          escapeHtml(item.id) +
          '">檢視詳情 →</button>' +
          "</div>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------------------
     TECHNOLOGY: Completed vs Planned + Honest Local RAG Retrieval Console
     ------------------------------------------------------------------------ */
  function renderTechnology() {
    const completedEl = document.getElementById("techCompletedList");
    const plannedEl = document.getElementById("techPlannedGrid");

    if (completedEl) {
      completedEl.innerHTML = DATA.techRoadmap.completed
        .map(function (item) {
          return (
            "<li>" +
            "<h4>" +
            escapeHtml(item.title) +
            '<span class="badge badge--done">已完成</span></h4>' +
            "<p>" +
            escapeHtml(item.detail) +
            "</p>" +
            "</li>"
          );
        })
        .join("");
    }

    if (plannedEl) {
      plannedEl.innerHTML = DATA.techRoadmap.planned
        .map(function (item) {
          return (
            '<article class="ai-module">' +
            '<div><span class="badge badge--planned">' +
            escapeHtml(item.phase) +
            "</span></div>" +
            "<h3>" +
            escapeHtml(item.title) +
            "</h3>" +
            "<p>" +
            escapeHtml(item.detail) +
            "</p>" +
            "</article>"
          );
        })
        .join("");
    }
  }

  function runLocalRagSearch(rawQuery) {
    const output = document.getElementById("ragOutput");
    if (!output) return;
    const q = rawQuery.trim();
    if (!q) {
      output.textContent = "請輸入檢索關鍵字或會話問題。";
      return;
    }

    const ql = q.toLowerCase();

    // 1. Smart corpus intent & token matching against the 15 real Hakka rows
    const corpusHits = CORPUS.filter(function (row) {
      const kws = (row.keywords || []).concat([
        row.id,
        row.mandarin,
        row.twWord,
        row.sgWord,
        row.twPinyin,
        row.sgPinyin,
        row.unit
      ]);
      return kws.some(function (kw) {
        const kwl = String(kw || "").toLowerCase();
        return kwl && (ql.includes(kwl) || kwl.includes(ql));
      });
    });

    // 2. Site-wide fieldwork, people & archive retrieval
    const hits = [];

    DATA.timeline.forEach(function (t) {
      if ((t.date + t.title + t.location + t.summary).toLowerCase().includes(ql)) {
        hits.push({
          source: "田野時間軸 · " + t.date,
          title: t.title,
          page: "fieldwork"
        });
      }
    });

    DATA.institutions.forEach(function (inst) {
      if ((inst.name + (inst.people || "") + inst.description + inst.focus).toLowerCase().includes(ql)) {
        hits.push({
          source: "交流機構 · " + inst.category,
          title: inst.name + (inst.people ? "（" + inst.people + "）" : ""),
          page: "fieldwork"
        });
      }
    });

    if (DATA.siteVisits) {
      DATA.siteVisits.forEach(function (v) {
        if ((v.title + v.category + v.description).toLowerCase().includes(ql)) {
          hits.push({
            source: "文化場域參觀 · " + v.category,
            title: v.title,
            page: "fieldwork"
          });
        }
      });
    }

    DATA.stories.forEach(function (s) {
      if ((s.name + s.role + s.location + s.summary).toLowerCase().includes(ql)) {
        hits.push({
          source: "受訪者與交流人物 · " + s.category,
          title: s.name + "（" + s.role + "）",
          page: "stories"
        });
      }
    });

    const fs = DATA.featuredStory;
    const fsText =
      fs.name +
      fs.lead +
      fs.chapters
        .map(function (c) {
          return c.title + c.summary;
        })
        .join(" ");
    if (fsText.toLowerCase().includes(ql)) {
      hits.push({
        source: "人物專題 · 重點企劃",
        title: "《李榮德專題》六大主題整理與逐字稿框架",
        page: "stories"
      });
    }

    DATA.archiveItems.forEach(function (arc) {
      if ((arc.id + arc.title + arc.person + arc.location + arc.summary).toLowerCase().includes(ql)) {
        hits.push({
          source: "數位典藏 · " + arc.id,
          title: arc.title,
          archiveId: arc.id
        });
      }
    });

    trackEvent("rag_query", {
      search_term: q,
      corpus_hits: corpusHits.length,
      site_hits: hits.length
    });

    if (corpusHits.length === 0 && hits.length === 0) {
      output.innerHTML =
        "<strong>嚴格檢索結果：查無對應核實資料（查詢：「" +
        escapeHtml(q) +
        "」）</strong>" +
        '<p class="muted" style="margin-top:8px;">依據本平台語料限定 RAG 原則，目前 ' +
        CORPUS.length +
        ' 筆實地語料與本站田野典藏未收錄此項目，系統不會自行推測或生成未經確認的新加坡大埔腔發音。你可以前往「文化與語言」瀏覽目前已收錄的 ' +
        CORPUS.length +
        " 筆教學語料與 26 組雙腔調真人發音。</p>" +
        '<div style="margin-top:12px;"><button class="btn btn--outline btn--sm" type="button" data-page="culture">查看全部 ' +
        CORPUS.length +
        " 筆實地語料 →</button></div>";
      return;
    }

    let html = "";

    if (corpusHits.length > 0) {
      html +=
        "<strong>台新客語差異教學回覆（命中 " +
        corpusHits.length +
        " 筆《客家話基礎會話課程》核實語料）</strong>" +
        '<p class="muted" style="font-size:var(--text-xs);margin-top:4px;">來源限定：data/hakka-corpus.js（零幻覺嚴格檢索模式）</p>' +
        corpusHits
          .map(function (row) {
            return (
              '<div class="rag-teaching-card">' +
              '<div class="rag-teaching-head">' +
              '<div><span class="archive-id">' +
              escapeHtml(row.id) +
              " · " +
              escapeHtml(row.unit) +
              '</span> <strong style="font-family:var(--font-serif);font-size:1.15rem;margin-left:6px;">「' +
              escapeHtml(row.mandarin) +
              "」</strong></div>" +
              '<span class="badge">' +
              escapeHtml(row.diffType) +
              "</span>" +
              "</div>" +
              '<div class="compare-pair">' +
              '<div class="dialect-box dialect-box--tw"><div class="dialect-head-row"><div class="dialect-label">台灣四縣腔</div>' +
              renderDialectAudioButton(row.twAudio, "▶ 聽四縣腔") +
              '</div><div class="dialect-word">' +
              escapeHtml(row.twWord) +
              '</div><div class="dialect-pinyin">' +
              escapeHtml(row.twPinyin) +
              "</div></div>" +
              '<div class="dialect-box dialect-box--sg"><div class="dialect-head-row"><div class="dialect-label">新加坡大埔腔</div>' +
              renderDialectAudioButton(row.sgAudio, "▶ 聽大埔腔") +
              '</div><div class="dialect-word">' +
              escapeHtml(row.sgWord) +
              '</div><div class="dialect-pinyin">' +
              escapeHtml(row.sgPinyin) +
              "</div></div>" +
              "</div>" +
              '<p style="margin-top:10px;font-size:var(--text-sm);"><strong>差異解析：</strong>' +
              escapeHtml(row.analysis) +
              "</p>" +
              (row.verifyNote
                ? '<div class="compare-verify" style="margin-top:8px;">' + escapeHtml(row.verifyNote) + "</div>"
                : "") +
              "</div>"
            );
          })
          .join("");
    }

    if (hits.length > 0) {
      html +=
        '<div style="margin-top:' +
        (corpusHits.length > 0 ? "18px" : "0") +
        ';">' +
        "<strong>站內田野與典藏關聯資料（命中 " +
        hits.length +
        " 筆）</strong>" +
        '<ul class="rag-hit-list">' +
        hits
          .slice(0, 5)
          .map(function (hit) {
            const actionBtn = hit.archiveId
              ? '<button class="btn btn--outline btn--sm" type="button" data-open-archive="' +
                escapeHtml(hit.archiveId) +
                '">檢視典藏</button>'
              : '<button class="btn btn--outline btn--sm" type="button" data-page="' +
                escapeHtml(hit.page) +
                '">前往章節</button>';
            return (
              '<li class="rag-hit-item">' +
              "<div>" +
              '<div class="muted" style="font-size:var(--text-xs);">' +
              escapeHtml(hit.source) +
              "</div>" +
              "<strong>" +
              escapeHtml(hit.title) +
              "</strong>" +
              "</div>" +
              actionBtn +
              "</li>"
            );
          })
          .join("") +
        "</ul></div>";
    }

    output.innerHTML = html;
  }

  /* ------------------------------------------------------------------------
     Modal / Lightbox Controller
     ------------------------------------------------------------------------ */
  function openModal(options) {
    const backdrop = document.getElementById("mediaModal");
    const eyebrow = document.getElementById("modalEyebrow");
    const title = document.getElementById("modalTitle");
    const mediaSlot = document.getElementById("modalMediaSlot");
    const body = document.getElementById("modalBody");
    if (!backdrop) return;

    eyebrow.textContent = options.eyebrow || "ARCHIVE RECORD";
    title.textContent = options.title || "";
    mediaSlot.innerHTML = options.mediaHtml || "";
    body.innerHTML = options.bodyHtml || "";

    backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
    const closeBtn = document.getElementById("modalCloseBtn");
    if (closeBtn) closeBtn.focus();
  }

  function closeModal() {
    const backdrop = document.getElementById("mediaModal");
    const mediaSlot = document.getElementById("modalMediaSlot");
    if (!backdrop) return;
    backdrop.classList.remove("open");
    document.body.style.overflow = "";
    if (mediaSlot) mediaSlot.innerHTML = "";
  }

  function openArchiveItemModal(archiveId) {
    const item = DATA.archiveItems.find(function (a) {
      return a.id === archiveId;
    });
    if (!item) return;

    trackEvent("archive_item_open", {
      archive_id: item.id,
      archive_type: item.type,
      archive_title: item.title,
      archive_location: item.location
    });

    let mediaHtml = "";
    if (item.type === "照片" && item.image) {
      mediaHtml =
        '<div class="modal-media"><img src="' +
        escapeHtml(item.image) +
        '" alt="' +
        escapeHtml(item.title) +
        '"></div>';
    } else if (item.type === "影片") {
      if (item.videoUrl) {
        const isLocal = item.videoUrl.endsWith(".mp4") || item.videoUrl.endsWith(".webm");
        mediaHtml =
          '<div class="modal-media">' +
          (isLocal
            ? '<video controls src="' + escapeHtml(item.videoUrl) + '"></video>'
            : '<iframe src="' +
              escapeHtml(item.videoUrl) +
              '" title="' +
              escapeHtml(item.title) +
              '" allow="autoplay" allowfullscreen></iframe>') +
          "</div>" +
          (item.videoExternalUrl
            ? '<div style="margin-bottom:14px;"><a class="text-link" href="' +
              escapeHtml(item.videoExternalUrl) +
              '" target="_blank" rel="noopener noreferrer">於 Google Drive 開啟影片原檔 ↗</a></div>'
            : "");
      } else {
        mediaHtml =
          '<div class="media-slot-box" style="margin-bottom:16px;"><h4>影片播放器預留槽位</h4><p>於 <code>data/site-data.js</code> 對應此典藏編號（' +
          escapeHtml(item.id) +
          "）的 <code>videoUrl</code> 填入 YouTube 嵌入連結或本地影片路徑即可直接播放。</p></div>";
      }
    } else if (item.type === "語音") {
      if (item.audioUrl) {
        mediaHtml =
          '<div style="margin-bottom:16px;"><audio controls style="width:100%;" src="' +
          escapeHtml(item.audioUrl) +
          '"></audio></div>';
      } else {
        mediaHtml =
          '<div class="media-slot-box" style="margin-bottom:16px;"><h4>語音播放器預留槽位</h4><p>將核實之 MP3 音檔放入 <code>assets/audio/</code> 並填入此項目之 <code>audioUrl</code>，即可於此處直接播放原音。</p></div>';
      }
    }

    const bodyHtml =
      "<p>" +
      escapeHtml(item.summary) +
      "</p>" +
      '<div class="modal-meta-table">' +
      "<div><strong>典藏編號</strong>" +
      escapeHtml(item.id) +
      "</div>" +
      "<div><strong>媒體類型</strong>" +
      escapeHtml(item.type) +
      "</div>" +
      "<div><strong>關聯人物／單位</strong>" +
      escapeHtml(item.person) +
      "</div>" +
      "<div><strong>拍攝／採集地點</strong>" +
      escapeHtml(item.location) +
      "</div>" +
      "<div><strong>日期</strong>" +
      escapeHtml(item.date) +
      "</div>" +
      "<div><strong>目前狀態</strong>" +
      escapeHtml(item.status) +
      "</div>" +
      "</div>" +
      '<div class="editorial-note"><strong>授權與使用原則：</strong>' +
      escapeHtml(item.rights) +
      "</div>";

    openModal({
      eyebrow: item.id + " · " + item.type,
      title: item.title,
      mediaHtml: mediaHtml,
      bodyHtml: bodyHtml
    });
  }

  function openTimelineModal(tlId) {
    const item = DATA.timeline.find(function (t) {
      return t.id === tlId;
    });
    if (!item) return;

    openModal({
      eyebrow: item.date + " · " + item.category,
      title: item.title,
      mediaHtml:
        '<div class="modal-media"><img src="' +
        escapeHtml(item.image) +
        '" alt="' +
        escapeHtml(item.imageCaption) +
        '"></div>',
      bodyHtml:
        "<p>" +
        escapeHtml(item.summary) +
        "</p>" +
        '<div class="editorial-note" style="margin-top:14px;"><strong>影像說明：</strong>' +
        escapeHtml(item.imageCaption) +
        "（" +
        escapeHtml(item.status) +
        "）</div>"
    });
  }

  function openInstitutionModal(instId) {
    const inst = DATA.institutions.find(function (i) {
      return i.id === instId;
    });
    if (!inst) return;

    openModal({
      eyebrow: inst.category + " · " + inst.dates,
      title: inst.name,
      bodyHtml:
        "<p>" +
        escapeHtml(inst.description) +
        "</p>" +
        '<div class="modal-meta-table">' +
        "<div><strong>交流日期</strong>" +
        escapeHtml(inst.dates) +
        "</div>" +
        "<div><strong>交流對象</strong>" +
        escapeHtml(inst.people || "待補入") +
        "</div>" +
        "<div><strong>交流重點</strong>" +
        escapeHtml(inst.focus) +
        "</div>" +
        "</div>" +
        '<p class="muted" style="font-size:var(--text-sm);">欲檢視與此場域關聯的照片、影片或筆記，請前往「數位典藏」依地點篩選。</p>'
    });
  }

  function openVisitModal(visitId) {
    const visit = (DATA.siteVisits || []).find(function (v) {
      return v.id === visitId;
    });
    if (!visit) return;

    openModal({
      eyebrow: visit.category,
      title: visit.title,
      mediaHtml:
        '<div class="modal-media"><img src="' +
        escapeHtml(visit.image) +
        '" alt="' +
        escapeHtml(visit.title) +
        '"></div>',
      bodyHtml:
        "<p>" +
        escapeHtml(visit.description) +
        "</p>" +
        '<div class="modal-meta-table">' +
        "<div><strong>參訪時間</strong>" +
        escapeHtml(visit.dateNote) +
        "</div>" +
        "<div><strong>資料狀態</strong>" +
        escapeHtml(visit.status) +
        "</div>" +
        "</div>"
    });
  }

  function openStoryModal(storyId) {
    const story = DATA.stories.find(function (s) {
      return s.id === storyId;
    });
    if (!story) return;

    openModal({
      eyebrow: story.category + " · " + story.date,
      title: story.name,
      mediaHtml:
        '<div class="modal-media"><img src="' +
        escapeHtml(story.image) +
        '" alt="' +
        escapeHtml(story.name) +
        '"></div>',
      bodyHtml:
        "<p><strong>" +
        escapeHtml(story.role) +
        "</strong>（" +
        escapeHtml(story.location) +
        "）</p>" +
        "<p>" +
        escapeHtml(story.summary) +
        "</p>" +
        '<div class="editorial-note" style="margin-top:16px;"><strong>資料整理狀態：</strong>' +
        escapeHtml(story.status) +
        "。本網站嚴格禁止虛構受訪者發言，待正式訪談紀錄完成核校與授權後即完整刊登。</div>"
    });
  }

  /* ------------------------------------------------------------------------
     Event Bindings
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // Global click delegation
    document.addEventListener("click", function (e) {
      const pageBtn = e.target.closest("[data-page]");
      if (pageBtn) {
        closeModal();
        navigateTo(pageBtn.dataset.page);
        return;
      }

      const tlFilter = e.target.closest("[data-tl-filter]");
      if (tlFilter) {
        state.timelineFilter = tlFilter.dataset.tlFilter;
        document.querySelectorAll("[data-tl-filter]").forEach(function (btn) {
          btn.classList.toggle("active", btn === tlFilter);
        });
        renderTimeline();
        return;
      }

      const storyFilter = e.target.closest("[data-story-filter]");
      if (storyFilter) {
        state.storyFilter = storyFilter.dataset.storyFilter;
        document.querySelectorAll("[data-story-filter]").forEach(function (btn) {
          btn.classList.toggle("active", btn === storyFilter);
        });
        renderOtherStories();
        return;
      }

      const cultureFilter = e.target.closest("[data-culture-filter]");
      if (cultureFilter) {
        state.cultureFilter = cultureFilter.dataset.cultureFilter;
        document.querySelectorAll("[data-culture-filter]").forEach(function (btn) {
          btn.classList.toggle("active", btn === cultureFilter);
        });
        renderCultureThemes();
        return;
      }

      const storyTab = e.target.closest("[data-story-tab]");
      if (storyTab) {
        const targetTab = storyTab.dataset.storyTab;
        document.querySelectorAll("[data-story-tab]").forEach(function (tab) {
          const isActive = tab === storyTab;
          tab.classList.toggle("active", isActive);
          tab.setAttribute("aria-selected", isActive ? "true" : "false");
        });
        document.querySelectorAll(".story-panel").forEach(function (panel) {
          panel.classList.toggle("active", panel.id === "story-panel-" + targetTab);
        });
        return;
      }

      const archiveTrigger = e.target.closest("[data-open-archive]");
      if (archiveTrigger) {
        openArchiveItemModal(archiveTrigger.dataset.openArchive);
        return;
      }

      const tlTrigger = e.target.closest("[data-open-timeline]");
      if (tlTrigger) {
        openTimelineModal(tlTrigger.dataset.openTimeline);
        return;
      }

      const instTrigger = e.target.closest("[data-open-institution]");
      if (instTrigger) {
        openInstitutionModal(instTrigger.dataset.openInstitution);
        return;
      }

      const visitTrigger = e.target.closest("[data-open-visit]");
      if (visitTrigger) {
        openVisitModal(visitTrigger.dataset.openVisit);
        return;
      }

      const storyTrigger = e.target.closest("[data-open-story]");
      if (storyTrigger) {
        openStoryModal(storyTrigger.dataset.openStory);
        return;
      }

      const ragBtn = e.target.closest("[data-rag-query]");
      if (ragBtn) {
        const input = document.getElementById("ragInput");
        if (input) input.value = ragBtn.dataset.ragQuery;
        runLocalRagSearch(ragBtn.dataset.ragQuery);
        return;
      }

      const labViewTab = e.target.closest("[data-lab-view]");
      if (labViewTab) {
        const view = labViewTab.dataset.labView;
        state.labView = view;
        document.querySelectorAll("[data-lab-view]").forEach(function (tab) {
          const active = tab === labViewTab;
          tab.classList.toggle("active", active);
          tab.setAttribute("aria-selected", active ? "true" : "false");
        });
        const cardsPanel = document.getElementById("lab-panel-cards");
        const tablePanel = document.getElementById("lab-panel-table");
        const quizPanel = document.getElementById("lab-panel-quiz");
        const toolbar = document.getElementById("labCardToolbar");
        if (cardsPanel) cardsPanel.hidden = view !== "cards";
        if (tablePanel) tablePanel.hidden = view !== "table";
        if (quizPanel) quizPanel.hidden = view !== "quiz";
        if (toolbar) toolbar.style.display = view === "quiz" ? "none" : "flex";
        return;
      }

      const playBtn = e.target.closest("[data-play-audio]");
      if (playBtn) {
        e.stopPropagation();
        playCorpusAudio(playBtn.dataset.playAudio, playBtn);
        return;
      }

      const revealBox = e.target.closest("[data-reveal-box]");
      if (revealBox && state.selfTestMasked) {
        revealBox.classList.toggle("dialect-masked");
        return;
      }

      const quizChoice = e.target.closest("[data-quiz-choice]");
      if (quizChoice) {
        handleQuizChoice(quizChoice.dataset.quizChoice);
        return;
      }

      if (e.target.id === "quizNextBtn") {
        state.quiz.index++;
        state.quiz.answered = false;
        renderQuizStage();
        return;
      }

      if (e.target.id === "quizPlayAgainBtn") {
        buildQuizRound();
      }
    });

    // Keyboard activation for clickable figures
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeModal();
        closeMobileDrawer();
      }
      if (e.key === "Enter" || e.key === " ") {
        const target = e.target;
        if (target && target.getAttribute("role") === "button") {
          e.preventDefault();
          target.click();
        }
      }
    });

    // Featured Portrait lightbox trigger
    const portraitTrigger = document.getElementById("featuredPortraitTrigger");
    if (portraitTrigger) {
      portraitTrigger.addEventListener("click", function () {
        openArchiveItemModal("ARC-PH-003");
      });
    }

    // Mobile drawer toggle
    const menuToggle = document.getElementById("menuToggle");
    const mobileDrawer = document.getElementById("mobileDrawer");
    if (menuToggle && mobileDrawer) {
      menuToggle.addEventListener("click", function () {
        const isOpen = mobileDrawer.classList.toggle("open");
        menuToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
      });
    }

    // Language selector
    const langSelector = document.getElementById("langSelector");
    if (langSelector) {
      langSelector.addEventListener("change", function (e) {
        applyLanguage(e.target.value);
        trackEvent("language_switch", { language: e.target.value });
      });
    }

    // Outbound link tracking (YouTube, Hakka News, Instagram, Google Drive)
    document.addEventListener("click", function (e) {
      const extLink = e.target.closest('a[href^="http"]');
      if (extLink) {
        trackEvent("outbound_click", {
          link_url: extLink.href,
          link_text: (extLink.textContent || "").trim().slice(0, 80)
        });
      }
    });

    // Back-to-top button & Scroll depth tracking (25%, 50%, 75%, 100%)
    const backToTopBtn = document.getElementById("backToTopBtn");
    if (backToTopBtn) {
      backToTopBtn.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
        trackEvent("back_to_top_click", { page_section: state.currentPage });
      });
    }

    window.addEventListener(
      "scroll",
      function () {
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        if (backToTopBtn) {
          backToTopBtn.classList.toggle("visible", scrollTop > 420);
        }

        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        if (docHeight <= 0) return;
        const pct = Math.min(100, Math.round((scrollTop / docHeight) * 100));
        const sent = (scrollDepthSent[state.currentPage] = scrollDepthSent[state.currentPage] || {});
        [25, 50, 75, 100].forEach(function (milestone) {
          if (pct >= milestone && !sent[milestone]) {
            sent[milestone] = true;
            trackEvent("scroll_depth", {
              page_section: state.currentPage,
              percent_scrolled: milestone
            });
          }
        });
      },
      { passive: true }
    );

    // Lexicon search & Teaching Lab controls
    const lexiconInput = document.getElementById("lexiconSearch");
    const unitSelect = document.getElementById("corpusUnitFilter");
    const diffSelect = document.getElementById("corpusDiffFilter");
    const selfTestBtn = document.getElementById("toggleSelfTestBtn");
    const quizModeSel = document.getElementById("quizModeSelect");
    const quizRestartBtn = document.getElementById("quizRestartBtn");

    if (lexiconInput) {
      lexiconInput.addEventListener("input", function (e) {
        state.lexiconQuery = e.target.value;
        renderLexicon();
      });
    }
    if (unitSelect) {
      unitSelect.addEventListener("change", function (e) {
        state.corpusUnit = e.target.value;
        renderLexicon();
      });
    }
    if (diffSelect) {
      diffSelect.addEventListener("change", function (e) {
        state.corpusDiff = e.target.value;
        renderLexicon();
      });
    }
    if (selfTestBtn) {
      selfTestBtn.addEventListener("click", function () {
        state.selfTestMasked = !state.selfTestMasked;
        selfTestBtn.textContent = state.selfTestMasked ? "關閉遮字自測" : "開啟遮字自測";
        renderCompareCards();
      });
    }
    if (quizModeSel) {
      quizModeSel.addEventListener("change", function (e) {
        state.quiz.mode = e.target.value;
        buildQuizRound();
      });
    }
    if (quizRestartBtn) {
      quizRestartBtn.addEventListener("click", function () {
        buildQuizRound();
      });
    }

    // Archive filters & search
    const arcSearch = document.getElementById("archiveSearch");
    const arcType = document.getElementById("archiveTypeFilter");
    const arcLoc = document.getElementById("archiveLocationFilter");
    const arcTheme = document.getElementById("archiveThemeFilter");
    const arcReset = document.getElementById("archiveResetBtn");

    if (arcSearch) {
      arcSearch.addEventListener("input", function (e) {
        state.archive.query = e.target.value;
        renderArchive();
      });
    }
    if (arcType) {
      arcType.addEventListener("change", function (e) {
        state.archive.type = e.target.value;
        renderArchive();
      });
    }
    if (arcLoc) {
      arcLoc.addEventListener("change", function (e) {
        state.archive.location = e.target.value;
        renderArchive();
      });
    }
    if (arcTheme) {
      arcTheme.addEventListener("change", function (e) {
        state.archive.theme = e.target.value;
        renderArchive();
      });
    }
    if (arcReset) {
      arcReset.addEventListener("click", function () {
        state.archive = { query: "", type: "all", location: "all", theme: "all" };
        if (arcSearch) arcSearch.value = "";
        if (arcType) arcType.value = "all";
        if (arcLoc) arcLoc.value = "all";
        if (arcTheme) arcTheme.value = "all";
        renderArchive();
      });
    }

    // RAG Concept Form
    const ragForm = document.getElementById("ragForm");
    if (ragForm) {
      ragForm.addEventListener("submit", function (e) {
        e.preventDefault();
        const input = document.getElementById("ragInput");
        if (input) runLocalRagSearch(input.value);
      });
    }

    // Modal close events
    const modalCloseBtn = document.getElementById("modalCloseBtn");
    const modalBackdrop = document.getElementById("mediaModal");
    if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeModal);
    if (modalBackdrop) {
      modalBackdrop.addEventListener("click", function (e) {
        if (e.target === modalBackdrop) closeModal();
      });
    }

    // Browser hash navigation support
    window.addEventListener("hashchange", function () {
      const hashPage = window.location.hash.replace("#", "");
      if (VALID_PAGES.includes(hashPage)) {
        navigateTo(hashPage, false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Scheme C: Interactive Singapore Hakka Explorer Quiz
     ------------------------------------------------------------------------ */
  const explorerState = {
    index: 0,
    scores: { chronicler: 0, archivist: 0, linguist: 0, builder: 0 },
    completed: false,
    resultKey: null
  };

  function resetExplorerQuiz() {
    explorerState.index = 0;
    explorerState.scores = { chronicler: 0, archivist: 0, linguist: 0, builder: 0 };
    explorerState.completed = false;
    explorerState.resultKey = null;
    renderExplorerQuiz();
  }

  function renderExplorerQuiz() {
    const mount = document.getElementById("explorerQuizMount");
    const quizData = DATA.explorerQuiz;
    if (!mount || !quizData) return;

    if (explorerState.completed && explorerState.resultKey) {
      const res = quizData.archetypes[explorerState.resultKey];
      mount.innerHTML =
        '<div class="explorer-result-card">' +
        "<div>" +
        '<span class="explorer-result-badge">' +
        escapeHtml(res.code) +
        "</span>" +
        '<h3 class="explorer-result-title">你是：「' +
        escapeHtml(res.title) +
        "」</h3>" +
        '<p class="explorer-result-desc">' +
        escapeHtml(res.description) +
        "</p>" +
        '<div class="explorer-trait-list">' +
        res.traits
          .map(function (t) {
            return '<span class="explorer-trait-chip"># ' + escapeHtml(t) + "</span>";
          })
          .join("") +
        "</div>" +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
        '<button class="btn btn--outline btn--sm" type="button" id="explorerCopyBtn">複製結果文案分享</button>' +
        '<button class="btn btn--outline btn--sm" type="button" id="explorerRestartBtn">重新測驗</button>' +
        "</div>" +
        '<div id="explorerShareStatus" class="explorer-share-status" aria-live="polite"></div>' +
        "</div>" +
        '<div class="explorer-rec-box">' +
        "<h4>為你推薦的站內探索路線</h4>" +
        '<div class="explorer-rec-actions">' +
        '<button class="btn btn--primary btn--sm" type="button" data-page="' +
        escapeHtml(res.primaryPage) +
        '">' +
        escapeHtml(res.primaryLabel) +
        "</button>" +
        '<button class="btn btn--outline btn--sm" type="button" data-page="' +
        escapeHtml(res.secondaryPage) +
        '">' +
        escapeHtml(res.secondaryLabel) +
        "</button>" +
        "</div>" +
        "</div>" +
        "</div>";

      const restartBtn = document.getElementById("explorerRestartBtn");
      if (restartBtn) {
        restartBtn.addEventListener("click", resetExplorerQuiz);
      }

      const copyBtn = document.getElementById("explorerCopyBtn");
      if (copyBtn) {
        copyBtn.addEventListener("click", function () {
          const shareText =
            "我在《客在心底的名字》測出我的新加坡客家文化探索角色是「" +
            res.title +
            "」！一起來聽 26 組臺新客語真人發音與實地故事：" +
            window.location.origin +
            window.location.pathname;
          const statusEl = document.getElementById("explorerShareStatus");
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard
              .writeText(shareText)
              .then(function () {
                if (statusEl) statusEl.textContent = "已複製結果與網站連結，可直接貼至 LINE 或 IG 分享。";
              })
              .catch(function () {
                if (statusEl) statusEl.textContent = shareText;
              });
          } else if (statusEl) {
            statusEl.textContent = shareText;
          }
          trackEvent("explorer_quiz_share", { archetype: explorerState.resultKey, title: res.title });
        });
      }
      return;
    }

    const questions = quizData.questions;
    const current = questions[explorerState.index];
    const pct = Math.round((explorerState.index / questions.length) * 100);

    mount.innerHTML =
      '<div class="explorer-progress-row">' +
      "<span>" +
      escapeHtml(current.scenario) +
      "</span>" +
      "<span>第 " +
      (explorerState.index + 1) +
      " / " +
      questions.length +
      " 題</span>" +
      "</div>" +
      '<div class="explorer-progress-track"><div class="explorer-progress-fill" style="width:' +
      pct +
      '%;"></div></div>' +
      '<h3 class="explorer-question-title">' +
      escapeHtml(current.question) +
      "</h3>" +
      '<div class="explorer-options">' +
      current.options
        .map(function (opt) {
          return (
            '<button class="explorer-option-btn" type="button" data-explorer-type="' +
            escapeHtml(opt.type) +
            '">' +
            '<span class="explorer-option-tag">OPTION ' +
            escapeHtml(opt.tag) +
            "</span>" +
            '<span class="explorer-option-text">' +
            escapeHtml(opt.text) +
            "</span>" +
            "</button>"
          );
        })
        .join("") +
      "</div>";

    mount.querySelectorAll("[data-explorer-type]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const picked = btn.dataset.explorerType;
        if (explorerState.index === 0) {
          trackEvent("explorer_quiz_start", { first_choice: picked });
        }
        if (explorerState.scores[picked] !== undefined) {
          explorerState.scores[picked] += 1;
        }
        explorerState.index += 1;
        if (explorerState.index >= questions.length) {
          let bestKey = "chronicler";
          let bestScore = -1;
          Object.keys(explorerState.scores).forEach(function (k) {
            if (explorerState.scores[k] > bestScore) {
              bestScore = explorerState.scores[k];
              bestKey = k;
            }
          });
          explorerState.completed = true;
          explorerState.resultKey = bestKey;
          trackEvent("explorer_quiz_complete", {
            archetype: bestKey,
            title: quizData.archetypes[bestKey].title
          });
        }
        renderExplorerQuiz();
      });
    });
  }

  /* ------------------------------------------------------------------------
     Scheme D-1: Interactive Singapore 11-Day Fieldwork Map
     ------------------------------------------------------------------------ */
  let activeMapPinId = "pin-chayang";

  function renderFieldworkMap() {
    const mount = document.getElementById("sgFieldworkMap");
    const landmarks = DATA.mapLandmarks || [];
    if (!mount || !landmarks.length) return;

    const current =
      landmarks.find(function (lm) {
        return lm.id === activeMapPinId;
      }) || landmarks[0];

    const pinsHtml = landmarks
      .map(function (lm) {
        const isActive = lm.id === current.id;
        return (
          '<button class="sg-map-pin' +
          (isActive ? " active" : "") +
          '" type="button" style="left:' +
          lm.x +
          "%;top:" +
          lm.y +
          '%;" data-map-pin="' +
          escapeHtml(lm.id) +
          '" aria-label="' +
          escapeHtml(lm.num + " " + lm.name) +
          '" title="' +
          escapeHtml(lm.name) +
          '">' +
          escapeHtml(lm.num) +
          "</button>"
        );
      })
      .join("");

    const legendHtml = landmarks
      .map(function (lm) {
        const isActive = lm.id === current.id;
        return (
          '<button class="sg-map-chip' +
          (isActive ? " active" : "") +
          '" type="button" data-map-pin="' +
          escapeHtml(lm.id) +
          '">' +
          escapeHtml(lm.num + " " + lm.name.split("（")[0].split("・")[0]) +
          "</button>"
        );
      })
      .join("");

    mount.innerHTML =
      '<div class="sg-map-canvas">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">' +
      '<span class="eyebrow" style="margin:0;">SINGAPORE FIELDWORK CARTOGRAPHY · 2026/08/11 – 08/21</span>' +
      '<span style="font-size:11px;color:var(--ink-muted);font-family:var(--font-mono);">N ↑</span>' +
      "</div>" +
      '<div class="sg-map-svg-wrap">' +
      '<svg class="sg-map-svg" viewBox="0 0 800 500" role="img" aria-label="新加坡本島與聖淘沙 11 天田野踏查示意地圖">' +
      '<defs><pattern id="sgGrid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" stroke="#d5c8b0" stroke-width="0.7" opacity="0.55"/></pattern></defs>' +
      '<rect width="800" height="500" rx="10" fill="#e9e0ce"/>' +
      '<rect width="800" height="500" rx="10" fill="url(#sgGrid)"/>' +
      '<text x="410" y="64" text-anchor="middle" fill="#8b7d6b" font-size="12" letter-spacing="4" font-family="sans-serif">JOHOR STRAIT · 柔佛海峽</text>' +
      '<path d="M 96 250 C 110 210, 155 170, 225 145 C 295 120, 365 98, 435 104 C 510 110, 585 135, 650 165 C 715 195, 748 232, 730 270 C 712 308, 655 342, 585 362 C 515 382, 438 395, 360 385 C 285 375, 200 355, 145 318 C 110 294, 86 276, 96 250 Z" fill="#fcf8ef" stroke="#b28141" stroke-width="2.2"/>' +
      '<path d="M 600 132 C 624 122, 662 126, 672 142 C 655 152, 622 152, 600 132 Z" fill="#f6f1e7" stroke="#c4b59e" stroke-width="1.4"/>' +
      '<path d="M 342 414 C 365 405, 405 415, 412 436 C 392 448, 355 445, 342 414 Z" fill="#fcf8ef" stroke="#b28141" stroke-width="1.8"/>' +
      '<text x="176" y="220" fill="#8b7d6b" font-size="11" font-family="sans-serif">西部・文禮</text>' +
      '<text x="430" y="195" fill="#8b7d6b" font-size="11" font-family="sans-serif">中區・中央集水區</text>' +
      '<text x="645" y="255" fill="#8b7d6b" font-size="11" font-family="sans-serif">東區・芽籠／樟宜</text>' +
      '<text x="415" y="472" text-anchor="middle" fill="#8b7d6b" font-size="12" letter-spacing="4" font-family="sans-serif">SINGAPORE STRAIT · 新加坡海峽</text>' +
      "</svg>" +
      pinsHtml +
      "</div>" +
      '<div class="sg-map-legend" aria-label="快速切換地標">' +
      legendHtml +
      "</div>" +
      "</div>" +
      '<article class="sg-map-detail">' +
      '<img class="sg-map-detail-img" src="' +
      escapeHtml(current.image) +
      '" alt="' +
      escapeHtml(current.name) +
      '">' +
      '<div class="sg-map-detail-body">' +
      '<div class="sg-map-detail-meta">' +
      '<span class="badge">' +
      escapeHtml(current.category) +
      "</span>" +
      "<span>" +
      escapeHtml(current.date) +
      " · " +
      escapeHtml(current.area) +
      "</span>" +
      "</div>" +
      "<h3>" +
      escapeHtml(current.num + " · " + current.name) +
      "</h3>" +
      '<div style="font-size:var(--text-xs);color:var(--accent-brown);font-weight:600;">交流對象：' +
      escapeHtml(current.people) +
      "</div>" +
      "<p>" +
      escapeHtml(current.summary) +
      "</p>" +
      '<div style="margin-top:auto;padding-top:8px;">' +
      '<button class="btn btn--outline btn--sm" type="button" data-open-inst="' +
      escapeHtml(current.institutionId) +
      '">開啟完整場域與交流檔案 →</button>' +
      "</div>" +
      "</div>" +
      "</article>";

    mount.querySelectorAll("[data-map-pin]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeMapPinId = btn.dataset.mapPin;
        const picked = landmarks.find(function (l) {
          return l.id === activeMapPinId;
        });
        if (picked) {
          trackEvent("map_pin_select", { pin_id: picked.id, landmark: picked.name });
        }
        renderFieldworkMap();
      });
    });
  }

  /* ------------------------------------------------------------------------
     Scheme D-2: Video Voice Sampling Wall (Audio Highlights)
     ------------------------------------------------------------------------ */
  function renderAudioHighlights() {
    const grid = document.getElementById("audioHighlightsGrid");
    const items = DATA.audioHighlights || [];
    if (!grid || !items.length) return;

    grid.innerHTML = items
      .map(function (item) {
        return (
          '<article class="audio-highlight-card">' +
          '<div class="audio-highlight-top">' +
          "<div>" +
          '<span class="badge badge--done">' +
          escapeHtml(item.tag) +
          "</span>" +
          '<h3 class="audio-highlight-title">' +
          escapeHtml(item.title) +
          "</h3>" +
          "</div>" +
          '<span style="font-family:var(--font-mono);font-size:11px;color:var(--ink-muted);white-space:nowrap;">' +
          escapeHtml(item.duration) +
          "</span>" +
          "</div>" +
          '<div style="font-size:var(--text-xs);color:var(--accent-brown);font-weight:600;">' +
          escapeHtml(item.speaker) +
          "</div>" +
          '<blockquote class="audio-highlight-quote">' +
          escapeHtml(item.quote) +
          "</blockquote>" +
          '<audio class="audio-highlight-player" controls preload="none" data-highlight-id="' +
          escapeHtml(item.id) +
          '" data-highlight-title="' +
          escapeHtml(item.title) +
          '" src="' +
          escapeHtml(item.audioUrl) +
          '"></audio>' +
          '<div class="audio-highlight-meta">' +
          "<span>來源：" +
          escapeHtml(item.source) +
          "</span>" +
          "<span>實地影片原聲採樣 (.m4a)</span>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");

    const players = grid.querySelectorAll("audio[data-highlight-id]");
    players.forEach(function (audioEl) {
      audioEl.addEventListener("play", function () {
        if (activeAudio) {
          activeAudio.pause();
          activeAudio = null;
        }
        players.forEach(function (other) {
          if (other !== audioEl && !other.paused) {
            other.pause();
          }
        });
        trackEvent("audio_highlight_play", {
          highlight_id: audioEl.dataset.highlightId,
          highlight_title: audioEl.dataset.highlightTitle
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     Scroll Reveal (Animate On Scroll via IntersectionObserver)
     ------------------------------------------------------------------------ */
  function refreshScrollReveal() {
    const activeSection = document.querySelector(".page-section.active");
    if (!activeSection) return;

    const targets = activeSection.querySelectorAll(
      ".editorial-block, .spread-row, .toc-cell, .timeline-card, .institution-card, .story-card, .culture-card, .compare-card, .archive-card, .ai-card, .roadmap-panel, .audio-highlight-card, .explorer-quiz-shell, .sg-map-layout"
    );

    if (!("IntersectionObserver" in window)) {
      targets.forEach(function (el) {
        el.classList.add("is-visible");
      });
      return;
    }

    if (!scrollObserver) {
      scrollObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              scrollObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
      );
    }

    targets.forEach(function (el) {
      if (el.classList.contains("is-visible")) return;
      el.classList.add("reveal-on-scroll");
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) {
        el.classList.add("is-visible");
      } else {
        scrollObserver.observe(el);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */
  function init() {
    applyLanguage("zh-Hant");
    renderHomePhotoMosaic();
    renderExplorerQuiz();
    renderTeam();
    renderFieldworkMap();
    renderTimeline();
    renderInstitutions();
    renderSiteVisits();
    renderStreetInterviews();
    renderFeaturedStory();
    renderAudioHighlights();
    renderOtherStories();
    renderCultureThemes();
    renderCorpusStats();
    renderLexicon();
    buildQuizRound();
    renderArchive();
    renderTechnology();
    bindEvents();

    const initialHash = window.location.hash.replace("#", "");
    if (VALID_PAGES.includes(initialHash)) {
      navigateTo(initialHash, false);
    } else {
      refreshScrollReveal();
    }
  }

  init();
})();
