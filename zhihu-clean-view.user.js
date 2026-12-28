// ==UserScript==
// @name         知乎净界 / Zhihu Clean View
// @name:zh-CN   知乎净界
// @version      1.1.0
// @namespace    https://github.com/hao1196561270/zhihu-clean-view
// @license      MITNC-1.0
// @homepageURL  https://github.com/hao1196561270/zhihu-clean-view
// @description  知乎界面净化与排版美化：28个独立开关、分组搜索面板与预设、卡片圆角与顶栏美化、宽度调节、空白收起评论/回答与自动展开
// @match        *://www.zhihu.com/*
// @run-at       document-end
// ==/UserScript==

(function () {
    'use strict';

    const STYLE_ID = 'zhihu-hide-sides-style';
    const STORAGE_KEY = 'zhihu-hide-sides-options-v1';
    const UI_STORAGE_KEY = 'zhihu-hide-sides-options-v1.ui';
    const VALID_WIDTHS = [700, 860, 1000, 1140, 1260];

    const DEFAULTS = {
        hideLeftNav: true,
        hideRightTrending: true,
        hideQuestionSide: true,
        hideHotTab: true,
        hideFollowTab: false,
        hideCreator: true,
        hideAskButton: false,
        hideKanshan: true,
        hideFooter: false,
        hideSearchTopTabs: false,
        hideSearchFilter: false,
        hideZhida: true,
        hideAd: true,
        hideRelatedSearch: true,
        hideUserCard: false,
        hideArticleCard: false,
        hideSaltCard: false,
        hideVideoPinCard: false,
        hideQuestionCard: false,
        hideTopicCard: false,
        hideWriteArea: false,
        hideSearchWriteArea: true,
        centerContent: true,
        contentWidth: 1000,
        polishCards: true,
        fixExcerptOverlap: true,
        blankCollapse: true,
        clickCollapseComment: true,
        autoExpandExcerpt: false,
        panelOpen: false
    };

    const OPTIONS = Object.assign({}, DEFAULTS, (() => {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
        } catch (error) {
            return {};
        }
    })());
    if (typeof OPTIONS.contentWidth !== 'number' || !VALID_WIDTHS.includes(OPTIONS.contentWidth)) {
        OPTIONS.contentWidth = DEFAULTS.contentWidth;
    }
    OPTIONS.panelOpen = false;
    if (OPTIONS.blankCollapse && OPTIONS.autoExpandExcerpt) {
        OPTIONS.autoExpandExcerpt = false;
    }

    function saveOptions() {
        try {
            const snapshot = Object.assign({}, OPTIONS, { panelOpen: false });
            localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
        } catch (error) {}
    }

    let groupOpen = loadGroupOpen();

    function loadGroupOpen() {
        const fallback = [true, false, false, false, false];
        try {
            const saved = JSON.parse(localStorage.getItem(UI_STORAGE_KEY) || 'null');
            if (saved && Array.isArray(saved.groups)) {
                return fallback.map(function (_, i) {
                    return typeof saved.groups[i] === 'boolean' ? saved.groups[i] : fallback[i];
                });
            }
        } catch (error) {}
        return fallback;
    }

    function saveGroupOpen() {
        try {
            localStorage.setItem(UI_STORAGE_KEY, JSON.stringify({ groups: groupOpen.slice(0, 5) }));
        } catch (error) {}
    }

    const FEATURE_GROUPS = [
        ['页面侧栏与入口', [
            ['hideLeftNav', '隐藏左侧导航'],
            ['hideRightTrending', '隐藏右侧热搜栏（搜索/首页）'],
            ['hideQuestionSide', '隐藏问题页右栏'],
            ['hideFooter', '隐藏备案/页脚信息']
        ]],
        ['顶部导航', [
            ['hideHotTab', '去除热榜入口'],
            ['hideFollowTab', '隐藏顶部「关注」入口'],
            ['hideCreator', '隐藏「创作中心」入口'],
            ['hideAskButton', '隐藏顶部「提问」按钮'],
            ['hideKanshan', '隐藏看山/右下角悬浮按钮']
        ]],
        ['知乎直答与搜索界面', [
            ['hideZhida', '去除知乎直答（AI 入口/卡片/自动跳转）'],
            ['hideSearchTopTabs', '隐藏搜索类型标签栏（综合/用户等）'],
            ['hideSearchFilter', '隐藏搜索「筛选」入口'],
            ['hideSearchWriteArea', '隐藏搜索页「写回答」入口框']
        ]],
        ['卡片与推广内容', [
            ['hideAd', '隐藏搜索/信息流广告'],
            ['hideRelatedSearch', '隐藏「相关搜索」卡片'],
            ['hideUserCard', '隐藏搜索结果「用户」卡片'],
            ['hideArticleCard', '隐藏专栏文章卡片'],
            ['hideSaltCard', '隐藏盐选专栏/盐选内容卡片'],
            ['hideVideoPinCard', '隐藏视频/想法卡片'],
            ['hideQuestionCard', '隐藏知乎问题卡片（搜索）'],
            ['hideTopicCard', '隐藏话题/圈子卡片'],
            ['hideWriteArea', '隐藏首页「分享此刻的想法」输入框']
        ]],
        ['排版与交互功能', [
            ['centerContent', '主内容居中/自适应拉宽'],
            ['polishCards', '卡片与顶栏美化'],
            ['fixExcerptOverlap', '修复摘要与「阅读全文」重叠'],
            ['blankCollapse', '点击两侧空白收起回答'],
            ['clickCollapseComment', '点击收起评论'],
            ['autoExpandExcerpt', '自动展开全部「阅读全文」']
        ]]
    ];

    const PANEL_STYLE_ID = 'zhihu-hide-sides-panel-style';
    const TOGGLE_ID = 'zhihu-hide-sides-toggle';
    const PANEL_ID = 'zhihu-hide-sides-panel';

    const FEATURE_KEYWORDS = {
        hideLeftNav: '左侧 侧栏 导航 sidebar',
        hideRightTrending: '右侧 热搜 大家都在搜',
        hideQuestionSide: '问题页 右侧栏',
        hideFooter: '备案 页脚 footer',
        hideHotTab: '热榜 hot',
        hideFollowTab: '关注 follow',
        hideCreator: '创作中心 creator',
        hideAskButton: '提问 发布',
        hideKanshan: 'kanshan 悬浮 回到顶部 corner',
        hideZhida: '直答 ai 搜索 zhida',
        hideSearchTopTabs: '标签 综合 用户 搜索栏 tabs',
        hideSearchFilter: '筛选 filter',
        hideSearchWriteArea: '搜索 写回答 输入框',
        hideAd: '广告 推广 ad',
        hideRelatedSearch: '相关搜索 相关推荐',
        hideUserCard: '用户 卡片 people',
        hideArticleCard: '专栏 文章 article',
        hideSaltCard: '盐选 盐言 付费',
        hideVideoPinCard: '视频 想法 动态 video pin',
        hideQuestionCard: '问题 卡片 question',
        hideTopicCard: '话题 圈子 topic ring',
        hideWriteArea: '想法 输入框 发布器 writearea',
        centerContent: '居中 宽度 自适应 width',
        polishCards: '圆角 美化 毛玻璃 卡片 顶栏 polish',
        fixExcerptOverlap: '重叠 阅读全文 摘要 修复',
        blankCollapse: '空白 收起 折叠 点击 collapse',
        clickCollapseComment: '评论 收起 点击 折叠 comment 关闭',
        autoExpandExcerpt: '展开 阅读全文 自动 expand'
    };

    const HIDE_ONLY_KEYS = [
        'hideLeftNav', 'hideRightTrending', 'hideQuestionSide', 'hideFooter',
        'hideHotTab', 'hideFollowTab', 'hideCreator', 'hideAskButton', 'hideKanshan',
        'hideZhida', 'hideSearchTopTabs', 'hideSearchFilter', 'hideSearchWriteArea',
        'hideAd', 'hideRelatedSearch', 'hideUserCard', 'hideArticleCard',
        'hideSaltCard', 'hideVideoPinCard', 'hideQuestionCard', 'hideTopicCard',
        'hideWriteArea'
    ];
    const INTERACTION_OFF_KEYS = ['blankCollapse', 'autoExpandExcerpt', 'clickCollapseComment'];
    const ALL_SWITCH_KEYS = FEATURE_GROUPS.flatMap(function (g) { return g[1].map(function (it) { return it[0]; }); });
    const PROTECTION_KEYS = ['centerContent', 'fixExcerptOverlap', 'polishCards'];

    const ICON_SLIDERS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2.2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2.2" fill="currentColor" stroke="none"/><circle cx="8" cy="18" r="2.2" fill="currentColor" stroke="none"/></svg>';
    const ICON_CLOSE = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
    const ICON_SEARCH = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.6"/><path d="M10.5 10.5L14 14"/></svg>';
    const ICON_CHEVRON = '<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.2 2.8L7.4 6l-3.2 3.2"/></svg>';

    let lastRules = '';
    let scrollHeaderTick = false;
    let lastAutoExpand = false;
    let observer = null;

    function ensurePanelStyle() {
        let style = document.getElementById(PANEL_STYLE_ID);
        if (!style) {
            style = document.createElement('style');
            style.id = PANEL_STYLE_ID;
            (document.head || document.documentElement).appendChild(style);
        }
        if (style.dataset.zcvVer === '1.1.0') return;
        style.dataset.zcvVer = '1.1.0';
        style.textContent = `
            #${TOGGLE_ID} {
                position: fixed !important;
                left: 16px !important;
                bottom: 16px !important;
                z-index: 2147483646 !important;
                width: 36px !important;
                height: 36px !important;
                padding: 0 !important;
                margin: 0 !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                border-radius: 10px !important;
                border: 1px solid var(--GBK09A, #e5e6eb) !important;
                background-color: var(--GBK99A, #ffffff) !important;
                color: var(--GBK04A, #535861) !important;
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.04) !important;
                cursor: pointer !important;
                user-select: none !important;
                box-sizing: border-box !important;
                transition: background-color .16s ease, color .16s ease, border-color .16s ease, box-shadow .16s ease, transform .16s ease !important;
            }
            html[data-theme="dark"] #${TOGGLE_ID} {
                box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45) !important;
            }
            #${TOGGLE_ID}:hover {
                color: var(--MapInfo, #1772f6) !important;
                border-color: var(--MapInfo, #1772f6) !important;
                transform: translateY(-1px) !important;
                box-shadow: 0 6px 18px rgba(0, 0, 0, 0.12) !important;
            }
            #${TOGGLE_ID}.zcv-active {
                background-color: color-mix(in srgb, var(--MapInfo, #1772f6) 12%, var(--GBK99A, #ffffff)) !important;
                border-color: color-mix(in srgb, var(--MapInfo, #1772f6) 45%, transparent) !important;
                color: var(--MapInfo, #1772f6) !important;
            }
            #${TOGGLE_ID}:focus-visible {
                outline: none !important;
                box-shadow: 0 0 0 3px color-mix(in srgb, var(--MapInfo, #1772f6) 25%, transparent) !important;
            }
            #${TOGGLE_ID} svg { display: block !important; }

            #${PANEL_ID} {
                position: fixed !important;
                left: 16px !important;
                bottom: 62px !important;
                z-index: 2147483646 !important;
                width: 324px !important;
                max-width: calc(100vw - 32px) !important;
                max-height: min(76vh, 680px) !important;
                max-height: calc(100vh - 84px) !important;
                display: none;
                flex-direction: column !important;
                border-radius: 12px !important;
                border: 1px solid var(--GBK09A, #e5e6eb) !important;
                background-color: var(--GBK99A, #ffffff) !important;
                color: var(--GBK02A, #191b1f) !important;
                font-family: var(--zFontSansSerif, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif) !important;
                font-size: 13px !important;
                line-height: 1.4 !important;
                box-shadow: 0 12px 32px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.06) !important;
                overflow: hidden !important;
                box-sizing: border-box !important;
            }
            html[data-theme="dark"] #${PANEL_ID} {
                box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.04) !important;
            }
            #${PANEL_ID} *, #${PANEL_ID} *::before, #${PANEL_ID} *::after { box-sizing: border-box !important; }

            #${PANEL_ID} .zcv-head {
                display: flex !important;
                align-items: center !important;
                justify-content: space-between !important;
                padding: 12px 14px 10px !important;
                flex: 0 0 auto !important;
            }
            #${PANEL_ID} .zcv-brand {
                display: flex !important;
                align-items: center !important;
                gap: 8px !important;
                min-width: 0 !important;
            }
            #${PANEL_ID} .zcv-brand-icon {
                width: 26px !important;
                height: 26px !important;
                border-radius: 8px !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                color: var(--MapInfo, #1772f6) !important;
                background-color: color-mix(in srgb, var(--MapInfo, #1772f6) 12%, transparent) !important;
                flex: 0 0 auto !important;
            }
            #${PANEL_ID} .zcv-brand-icon svg { width: 15px !important; height: 15px !important; }
            #${PANEL_ID} .zcv-title {
                font-size: 14px !important;
                font-weight: 600 !important;
                color: var(--GBK02A, #191b1f) !important;
                letter-spacing: 0.01em !important;
                line-height: 1.3 !important;
            }
            #${PANEL_ID} .zcv-ver {
                font-size: 10px !important;
                font-weight: 500 !important;
                color: var(--GBK06A, #9196a1) !important;
                background-color: color-mix(in srgb, var(--GBK02A, #191b1f) 6%, transparent) !important;
                padding: 1px 5px !important;
                border-radius: 4px !important;
                line-height: 1.4 !important;
            }
            #${PANEL_ID} .zcv-close {
                width: 28px !important;
                height: 28px !important;
                padding: 0 !important;
                margin: 0 -4px 0 0 !important;
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                border: none !important;
                border-radius: 6px !important;
                background: transparent !important;
                color: var(--GBK06A, #9196a1) !important;
                cursor: pointer !important;
                transition: background-color .15s ease, color .15s ease !important;
            }
            #${PANEL_ID} .zcv-close:hover {
                background-color: color-mix(in srgb, var(--GBK02A, #191b1f) 7%, transparent) !important;
                color: var(--GBK02A, #191b1f) !important;
            }

            #${PANEL_ID} .zcv-top {
                padding: 0 14px 10px !important;
                border-bottom: 1px solid var(--GBK09A, #e5e6eb) !important;
                flex: 0 0 auto !important;
            }
            #${PANEL_ID} .zcv-presets {
                display: flex !important;
                gap: 6px !important;
                margin-bottom: 9px !important;
            }
            #${PANEL_ID} .zcv-preset {
                flex: 1 1 0 !important;
                height: 28px !important;
                margin: 0 !important;
                padding: 0 4px !important;
                border-radius: 7px !important;
                border: 1px solid var(--GBK09A, #e5e6eb) !important;
                background-color: var(--GBK99A, #ffffff) !important;
                color: var(--GBK04A, #535861) !important;
                font-family: inherit !important;
                font-size: 12px !important;
                font-weight: 500 !important;
                line-height: 1 !important;
                cursor: pointer !important;
                white-space: nowrap !important;
                transition: background-color .15s ease, color .15s ease, border-color .15s ease !important;
            }
            #${PANEL_ID} .zcv-preset:hover {
                background-color: color-mix(in srgb, var(--GBK02A, #191b1f) 4%, var(--GBK99A, #ffffff)) !important;
                color: var(--GBK02A, #191b1f) !important;
                border-color: var(--GBK06A, #9196a1) !important;
            }
            #${PANEL_ID} .zcv-preset.zcv-preset-minimal {
                color: var(--MapInfo, #1772f6) !important;
                background-color: color-mix(in srgb, var(--MapInfo, #1772f6) 9%, var(--GBK99A, #ffffff)) !important;
                border-color: color-mix(in srgb, var(--MapInfo, #1772f6) 28%, transparent) !important;
            }
            #${PANEL_ID} .zcv-preset.zcv-preset-minimal:hover {
                background-color: color-mix(in srgb, var(--MapInfo, #1772f6) 15%, var(--GBK99A, #ffffff)) !important;
                border-color: color-mix(in srgb, var(--MapInfo, #1772f6) 48%, transparent) !important;
            }
            #${PANEL_ID} .zcv-preset:active { transform: translateY(0.5px) !important; }
            #${PANEL_ID} button:focus-visible, #${PANEL_ID} select:focus-visible {
                outline: none !important;
                box-shadow: 0 0 0 2px color-mix(in srgb, var(--MapInfo, #1772f6) 28%, transparent) !important;
            }

            #${PANEL_ID} .zcv-search {
                display: flex !important;
                align-items: center !important;
                gap: 7px !important;
                height: 32px !important;
                padding: 0 8px 0 10px !important;
                border-radius: 8px !important;
                border: 1px solid transparent !important;
                background-color: color-mix(in srgb, var(--GBK02A, #191b1f) 5%, transparent) !important;
                color: var(--GBK06A, #9196a1) !important;
                transition: background-color .15s ease, border-color .15s ease !important;
            }
            html[data-theme="dark"] #${PANEL_ID} .zcv-search {
                background-color: rgba(255, 255, 255, 0.06) !important;
            }
            #${PANEL_ID} .zcv-search:focus-within {
                background-color: var(--GBK99A, #ffffff) !important;
                border-color: var(--MapInfo, #1772f6) !important;
                color: var(--MapInfo, #1772f6) !important;
            }
            #${PANEL_ID} .zcv-search svg { flex: 0 0 auto !important; display: block !important; }
            #${PANEL_ID} .zcv-search input {
                flex: 1 1 auto !important;
                min-width: 0 !important;
                height: 100% !important;
                padding: 0 !important;
                margin: 0 !important;
                border: none !important;
                outline: none !important;
                background: transparent !important;
                box-shadow: none !important;
                color: var(--GBK02A, #191b1f) !important;
                font-family: inherit !important;
                font-size: 12px !important;
                line-height: 1 !important;
            }
            #${PANEL_ID} .zcv-search input::placeholder { color: var(--GBK06A, #9196a1) !important; }
            #${PANEL_ID} .zcv-search-clear {
                display: none !important;
                width: 18px !important;
                height: 18px !important;
                padding: 0 !important;
                margin: 0 !important;
                border: none !important;
                border-radius: 50% !important;
                background-color: color-mix(in srgb, var(--GBK02A, #191b1f) 12%, transparent) !important;
                color: var(--GBK04A, #535861) !important;
                font-size: 12px !important;
                line-height: 18px !important;
                text-align: center !important;
                cursor: pointer !important;
            }
            #${PANEL_ID} .zcv-search-clear:hover {
                background-color: color-mix(in srgb, var(--GBK02A, #191b1f) 20%, transparent) !important;
            }
            #${PANEL_ID} .zcv-search.zcv-has-query .zcv-search-clear { display: inline-flex !important; align-items: center !important; justify-content: center !important; }

            #${PANEL_ID} .zcv-filter-bar {
                display: none !important;
                align-items: center !important;
                justify-content: space-between !important;
                padding: 7px 16px 0 !important;
                font-size: 11px !important;
                color: var(--GBK06A, #9196a1) !important;
                flex: 0 0 auto !important;
            }
            #${PANEL_ID} .zcv-filter-bar.zcv-visible { display: flex !important; }
            #${PANEL_ID} .zcv-filter-reset {
                padding: 0 !important;
                border: none !important;
                background: transparent !important;
                color: var(--MapInfo, #1772f6) !important;
                font-size: 11px !important;
                cursor: pointer !important;
            }

            #${PANEL_ID} .zcv-body {
                overflow-y: auto !important;
                overscroll-behavior: contain !important;
                padding: 8px 10px 10px !important;
                flex: 1 1 auto !important;
                scrollbar-width: thin !important;
                scrollbar-color: rgba(140, 140, 150, 0.35) transparent !important;
            }
            #${PANEL_ID} .zcv-body::-webkit-scrollbar { width: 6px !important; }
            #${PANEL_ID} .zcv-body::-webkit-scrollbar-thumb {
                background: rgba(140, 140, 150, 0.32) !important;
                border-radius: 3px !important;
            }
            #${PANEL_ID} .zcv-body::-webkit-scrollbar-track { background: transparent !important; }

            #${PANEL_ID} .zcv-group { margin: 0 0 3px !important; }
            #${PANEL_ID} .zcv-group-btn {
                width: 100% !important;
                min-height: 34px !important;
                margin: 0 !important;
                padding: 7px 10px !important;
                display: flex !important;
                align-items: center !important;
                justify-content: space-between !important;
                gap: 8px !important;
                border: none !important;
                border-radius: 8px !important;
                background: transparent !important;
                color: var(--GBK02A, #191b1f) !important;
                font-family: inherit !important;
                text-align: left !important;
                cursor: pointer !important;
                transition: background-color .15s ease !important;
            }
            #${PANEL_ID} .zcv-group-btn:hover {
                background-color: color-mix(in srgb, var(--GBK02A, #191b1f) 4%, transparent) !important;
            }
            #${PANEL_ID} .zcv-group-left {
                display: flex !important;
                align-items: center !important;
                gap: 7px !important;
                font-size: 13px !important;
                font-weight: 600 !important;
            }
            #${PANEL_ID} .zcv-chevron {
                display: inline-flex !important;
                color: var(--GBK06A, #9196a1) !important;
                transform: rotate(0deg) !important;
                transition: transform .18s ease !important;
            }
            #${PANEL_ID} .zcv-group.zcv-open .zcv-chevron { transform: rotate(90deg) !important; }
            #${PANEL_ID} .zcv-badge {
                font-size: 11px !important;
                font-weight: 500 !important;
                color: var(--GBK06A, #9196a1) !important;
                background-color: color-mix(in srgb, var(--GBK02A, #191b1f) 6%, transparent) !important;
                padding: 1px 7px !important;
                border-radius: 999px !important;
                font-variant-numeric: tabular-nums !important;
            }
            #${PANEL_ID} .zcv-badge.zcv-all-on {
                color: var(--MapInfo, #1772f6) !important;
                background-color: color-mix(in srgb, var(--MapInfo, #1772f6) 11%, transparent) !important;
            }
            #${PANEL_ID} .zcv-group-items {
                display: none !important;
                padding: 0 2px 4px !important;
            }
            #${PANEL_ID} .zcv-group.zcv-open .zcv-group-items { display: block !important; }

            #${PANEL_ID} .zcv-item { margin: 1px 0 !important; }
            #${PANEL_ID} label.zcv-row {
                display: flex !important;
                align-items: center !important;
                justify-content: space-between !important;
                gap: 12px !important;
                padding: 7px 10px !important;
                margin: 0 !important;
                border-radius: 8px !important;
                cursor: pointer !important;
                font-weight: 400 !important;
                transition: background-color .14s ease !important;
            }
            #${PANEL_ID} label.zcv-row:hover {
                background-color: color-mix(in srgb, var(--GBK02A, #191b1f) 4%, transparent) !important;
            }
            #${PANEL_ID} .zcv-row-text {
                flex: 1 1 auto !important;
                min-width: 0 !important;
                display: flex !important;
                flex-direction: column !important;
                gap: 2px !important;
            }
            #${PANEL_ID} .zcv-label {
                font-size: 13px !important;
                color: var(--GBK02A, #191b1f) !important;
                line-height: 1.4 !important;
                font-weight: 400 !important;
            }
            #${PANEL_ID} .zcv-hint {
                font-size: 11px !important;
                color: var(--GBK06A, #9196a1) !important;
                line-height: 1.35 !important;
            }
            #${PANEL_ID} .zcv-item input[type="checkbox"] {
                position: absolute !important;
                opacity: 0 !important;
                width: 1px !important;
                height: 1px !important;
                margin: 0 !important;
                padding: 0 !important;
                pointer-events: none !important;
            }
            #${PANEL_ID} .zcv-switch {
                position: relative !important;
                display: inline-block !important;
                width: 34px !important;
                height: 20px !important;
                flex: 0 0 34px !important;
                border-radius: 999px !important;
                background-color: rgba(120, 120, 128, 0.26) !important;
                transition: background-color .18s ease !important;
                vertical-align: middle !important;
            }
            html[data-theme="dark"] #${PANEL_ID} .zcv-switch {
                background-color: rgba(120, 120, 128, 0.36) !important;
            }
            #${PANEL_ID} .zcv-switch::after {
                content: "" !important;
                position: absolute !important;
                top: 2px !important;
                left: 2px !important;
                width: 16px !important;
                height: 16px !important;
                border-radius: 50% !important;
                background: #ffffff !important;
                box-shadow: 0 1px 3px rgba(0, 0, 0, 0.28), 0 1px 1px rgba(0, 0, 0, 0.12) !important;
                transition: transform .18s cubic-bezier(.2, .8, .2, 1) !important;
            }
            #${PANEL_ID} input:checked + .zcv-switch {
                background-color: var(--MapInfo, #1772f6) !important;
            }
            #${PANEL_ID} input:checked + .zcv-switch::after {
                transform: translateX(14px) !important;
            }
            #${PANEL_ID} input:focus-visible + .zcv-switch {
                box-shadow: 0 0 0 3px color-mix(in srgb, var(--MapInfo, #1772f6) 25%, transparent) !important;
            }

            #${PANEL_ID} .zcv-width-row {
                display: flex !important;
                align-items: center !important;
                justify-content: space-between !important;
                gap: 12px !important;
                padding: 7px 10px !important;
                margin: 1px 0 !important;
                border-radius: 8px !important;
            }
            #${PANEL_ID} .zcv-width-row:hover {
                background-color: color-mix(in srgb, var(--GBK02A, #191b1f) 4%, transparent) !important;
            }
            #${PANEL_ID} .zcv-width-row.zcv-disabled .zcv-label { color: var(--GBK06A, #9196a1) !important; }
            #${PANEL_ID} .zcv-width-row select {
                width: 112px !important;
                height: 28px !important;
                flex: 0 0 112px !important;
                margin: 0 !important;
                padding: 0 24px 0 10px !important;
                border-radius: 6px !important;
                border: 1px solid var(--GBK09A, #e5e6eb) !important;
                background-color: var(--GBK99A, #ffffff) !important;
                background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'><path d='M3 4.5L6 7.5L9 4.5' fill='none' stroke='%239196a1' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'/></svg>") !important;
                background-repeat: no-repeat !important;
                background-position: right 8px center !important;
                color: var(--GBK02A, #191b1f) !important;
                font-family: inherit !important;
                font-size: 12px !important;
                line-height: 26px !important;
                cursor: pointer !important;
                appearance: none !important;
                -webkit-appearance: none !important;
                transition: border-color .15s ease, opacity .15s ease !important;
            }
            #${PANEL_ID} .zcv-width-row select:hover:not(:disabled) {
                border-color: var(--GBK06A, #9196a1) !important;
            }
            #${PANEL_ID} .zcv-width-row select:disabled {
                opacity: 0.45 !important;
                cursor: not-allowed !important;
            }

            #${PANEL_ID} .zcv-empty {
                display: none;
                padding: 22px 10px 20px !important;
                text-align: center !important;
                color: var(--GBK06A, #9196a1) !important;
                font-size: 12px !important;
            }
            #${PANEL_ID} .zcv-foot {
                flex: 0 0 auto !important;
                padding: 7px 14px !important;
                border-top: 1px solid var(--GBK09A, #e5e6eb) !important;
                display: flex !important;
                align-items: center !important;
                justify-content: space-between !important;
                font-size: 11px !important;
                color: var(--GBK06A, #9196a1) !important;
            }
        `;
    }

    const MUTEX_HINTS = {
        blankCollapse: '与「自动展开全部阅读全文」互斥',
        autoExpandExcerpt: '与「点击两侧空白收起回答」互斥'
    };

    function isSearchActive(panel) {
        const input = panel && panel.querySelector('.zcv-search input');
        return !!(input && input.value.trim());
    }

    function refreshPanelFilter() {
        const panel = document.getElementById(PANEL_ID);
        if (!panel) return;
        const searchInput = panel.querySelector('.zcv-search input');
        const rawQuery = searchInput ? searchInput.value : '';
        const query = rawQuery.trim().toLowerCase();
        const terms = query ? query.split(/\s+/).filter(Boolean) : [];
        const searchWrap = panel.querySelector('.zcv-search');
        if (searchWrap) searchWrap.classList.toggle('zcv-has-query', rawQuery.length > 0);

        const groups = panel.querySelectorAll('.zcv-body .zcv-group');
        let totalOn = 0;
        let totalAll = 0;
        let visibleTotal = 0;

        groups.forEach(function (groupEl) {
            const gi = parseInt(groupEl.getAttribute('data-zcv-group') || '0', 10) || 0;
            const items = groupEl.querySelectorAll('.zcv-item');
            let onCount = 0;
            let itemTotal = 0;
            let matchCount = 0;

            items.forEach(function (item) {
                const key = item.getAttribute('data-zcv-key');
                if (key !== 'contentWidth') {
                    itemTotal++;
                    if (OPTIONS[key]) onCount++;
                }
                const hay = item.getAttribute('data-zcv-search') || '';
                const matched = !terms.length || terms.every(function (t) { return hay.indexOf(t) !== -1; });
                item.style.display = matched ? '' : 'none';
                if (matched) matchCount++;
            });

            totalOn += onCount;
            totalAll += itemTotal;
            visibleTotal += terms.length ? matchCount : 1;

            const isOpen = terms.length ? matchCount > 0 : !!groupOpen[gi];
            groupEl.classList.toggle('zcv-open', isOpen);
            groupEl.style.display = terms.length && matchCount === 0 ? 'none' : '';
            const gBtn = groupEl.querySelector('.zcv-group-btn');
            if (gBtn) gBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            const badge = groupEl.querySelector('.zcv-badge');
            if (badge) {
                badge.textContent = onCount + '/' + itemTotal;
                badge.classList.toggle('zcv-all-on', onCount === itemTotal);
            }
        });

        const filterBar = panel.querySelector('.zcv-filter-bar');
        if (filterBar) {
            filterBar.classList.toggle('zcv-visible', !!query);
            const countEl = filterBar.querySelector('.zcv-filter-count');
            if (countEl) {
                let matchedOptions = 0;
                panel.querySelectorAll('.zcv-item').forEach(function (it) {
                    if (it.style.display !== 'none') matchedOptions++;
                });
                countEl.textContent = '匹配 ' + matchedOptions + ' 项';
            }
        }
        const emptyEl = panel.querySelector('.zcv-empty');
        if (emptyEl) {
            const showEmpty = terms.length > 0 && visibleTotal === 0;
            emptyEl.style.display = showEmpty ? 'block' : 'none';
            if (showEmpty) emptyEl.textContent = '未找到匹配「' + rawQuery.trim() + '」的功能';
        }
        const footCount = panel.querySelector('.zcv-foot-count');
        if (footCount) footCount.textContent = '启用 ' + totalOn + '/' + totalAll;
    }

    function syncPanel() {
        const panel = document.getElementById(PANEL_ID);
        const toggle = document.getElementById(TOGGLE_ID);
        if (toggle) {
            toggle.classList.toggle('zcv-active', !!OPTIONS.panelOpen);
            toggle.setAttribute('aria-expanded', OPTIONS.panelOpen ? 'true' : 'false');
            toggle.title = OPTIONS.panelOpen ? '关闭知乎净界面板 (Esc)' : '知乎净界面板';
        }
        if (!panel) return;
        panel.style.display = OPTIONS.panelOpen ? 'flex' : 'none';

        for (const [, items] of FEATURE_GROUPS) {
            for (const [key] of items) {
                const input = document.getElementById(`${PANEL_ID}-${key}`);
                if (input && input.type === 'checkbox') input.checked = !!OPTIONS[key];
            }
        }

        const select = document.getElementById(`${PANEL_ID}-contentWidth`);
        if (select) {
            if (select.value !== String(OPTIONS.contentWidth)) select.value = String(OPTIONS.contentWidth);
            select.disabled = !OPTIONS.centerContent;
            const widthRow = select.closest('.zcv-width-row');
            if (widthRow) {
                widthRow.classList.toggle('zcv-disabled', !OPTIONS.centerContent);
                const hint = widthRow.querySelector('.zcv-width-hint');
                if (hint) hint.style.display = OPTIONS.centerContent ? 'none' : 'block';
            }
        }

        refreshPanelFilter();
    }

    function setPanelOpen(open) {
        OPTIONS.panelOpen = !!open;
        const panel = document.getElementById(PANEL_ID);
        if (panel && !OPTIONS.panelOpen) {
            const input = panel.querySelector('.zcv-search input');
            if (input) input.value = '';
            const body = panel.querySelector('.zcv-body');
            if (body) body.scrollTop = 0;
        }
        syncPanel();
    }

    function togglePanel() {
        setPanelOpen(!OPTIONS.panelOpen);
    }

    function makeSwitchRow(key, label) {
        const item = document.createElement('div');
        item.className = 'zcv-item';
        item.setAttribute('data-zcv-key', key);
        item.setAttribute('data-zcv-search', (label + ' ' + key + ' ' + (FEATURE_KEYWORDS[key] || '')).toLowerCase());

        const row = document.createElement('label');
        row.className = 'zcv-row';

        const textWrap = document.createElement('span');
        textWrap.className = 'zcv-row-text';
        const labelSpan = document.createElement('span');
        labelSpan.className = 'zcv-label';
        labelSpan.textContent = label;
        textWrap.appendChild(labelSpan);

        if (MUTEX_HINTS[key]) {
            const hint = document.createElement('span');
            hint.className = 'zcv-hint';
            hint.textContent = MUTEX_HINTS[key];
            textWrap.appendChild(hint);
        }

        const input = document.createElement('input');
        input.id = `${PANEL_ID}-${key}`;
        input.type = 'checkbox';
        input.checked = !!OPTIONS[key];
        input.addEventListener('change', function () {
            const next = input.checked;
            if (next && key === 'blankCollapse') OPTIONS.autoExpandExcerpt = false;
            if (next && key === 'autoExpandExcerpt') OPTIONS.blankCollapse = false;
            OPTIONS[key] = next;
            saveOptions();
            apply(true);
            syncPanel();
        });

        const sw = document.createElement('span');
        sw.className = 'zcv-switch';
        sw.setAttribute('aria-hidden', 'true');

        row.appendChild(textWrap);
        row.appendChild(input);
        row.appendChild(sw);
        item.appendChild(row);
        return item;
    }

    function makeWidthRow() {
        const item = document.createElement('div');
        item.className = 'zcv-item';
        item.setAttribute('data-zcv-key', 'contentWidth');
        item.setAttribute('data-zcv-search', ('内容宽度 宽度 width px ' + VALID_WIDTHS.join(' ')).toLowerCase());

        const widthRow = document.createElement('div');
        widthRow.className = 'zcv-width-row';

        const textWrap = document.createElement('span');
        textWrap.className = 'zcv-row-text';
        const labelSpan = document.createElement('span');
        labelSpan.className = 'zcv-label';
        labelSpan.textContent = '内容宽度';
        textWrap.appendChild(labelSpan);
        const hint = document.createElement('span');
        hint.className = 'zcv-hint zcv-width-hint';
        hint.textContent = '需开启「主内容居中/自适应拉宽」';
        hint.style.display = OPTIONS.centerContent ? 'none' : 'block';
        textWrap.appendChild(hint);

        const select = document.createElement('select');
        select.id = `${PANEL_ID}-contentWidth`;
        select.setAttribute('aria-label', '内容宽度');
        for (const w of VALID_WIDTHS) {
            const opt = document.createElement('option');
            opt.value = String(w);
            opt.textContent = w + ' px' + (w === DEFAULTS.contentWidth ? '（默认）' : '');
            select.appendChild(opt);
        }
        select.value = String(OPTIONS.contentWidth);
        select.disabled = !OPTIONS.centerContent;
        select.addEventListener('change', function () {
            const w = parseInt(select.value, 10);
            if (VALID_WIDTHS.includes(w)) {
                OPTIONS.contentWidth = w;
                saveOptions();
                apply(true);
                syncPanel();
            }
        });

        widthRow.appendChild(textWrap);
        widthRow.appendChild(select);
        item.appendChild(widthRow);
        return item;
    }

    function clearPanelSearch(panel, focusInput) {
        const input = panel.querySelector('.zcv-search input');
        if (input) {
            input.value = '';
            if (focusInput) input.focus();
        }
        refreshPanelFilter();
    }

    function ensurePanel() {
        ensurePanelStyle();
        const host = document.body || document.documentElement;
        if (!host) return;

        let toggle = document.getElementById(TOGGLE_ID);
        if (!toggle) {
            toggle = document.createElement('button');
            toggle.id = TOGGLE_ID;
            toggle.type = 'button';
            toggle.innerHTML = ICON_SLIDERS;
            toggle.setAttribute('aria-label', '知乎净界设置');
            toggle.setAttribute('aria-expanded', 'false');
            toggle.title = '知乎净界面板';
            toggle.addEventListener('click', function (event) {
                event.preventDefault();
                event.stopPropagation();
                togglePanel();
            });
            host.appendChild(toggle);
        } else if (!toggle.querySelector('svg')) {
            toggle.textContent = '';
            toggle.innerHTML = ICON_SLIDERS;
        }

        let panel = document.getElementById(PANEL_ID);
        if (panel && !panel.querySelector('.zcv-group')) {
            panel.remove();
            panel = null;
        }
        if (panel) {
            syncPanel();
            return;
        }

        panel = document.createElement('div');
        panel.id = PANEL_ID;
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', '知乎净界设置');
        panel.addEventListener('click', function (event) {
            event.stopPropagation();
        });
        panel.addEventListener('mousedown', function (event) {
            event.stopPropagation();
        });

        const head = document.createElement('div');
        head.className = 'zcv-head';
        const brand = document.createElement('div');
        brand.className = 'zcv-brand';
        const brandIcon = document.createElement('span');
        brandIcon.className = 'zcv-brand-icon';
        brandIcon.innerHTML = ICON_SLIDERS;
        const titleEl = document.createElement('span');
        titleEl.className = 'zcv-title';
        titleEl.textContent = '知乎净界';
        const verEl = document.createElement('span');
        verEl.className = 'zcv-ver';
        verEl.textContent = 'v1.1.0';
        brand.appendChild(brandIcon);
        brand.appendChild(titleEl);
        brand.appendChild(verEl);

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'zcv-close';
        closeBtn.innerHTML = ICON_CLOSE;
        closeBtn.setAttribute('aria-label', '关闭面板');
        closeBtn.title = '关闭 (Esc)';
        closeBtn.addEventListener('click', function (event) {
            event.stopPropagation();
            setPanelOpen(false);
        });
        head.appendChild(brand);
        head.appendChild(closeBtn);

        const top = document.createElement('div');
        top.className = 'zcv-top';
        const presets = document.createElement('div');
        presets.className = 'zcv-presets';

        const presetDefault = document.createElement('button');
        presetDefault.type = 'button';
        presetDefault.className = 'zcv-preset';
        presetDefault.textContent = '恢复默认';
        presetDefault.title = '全部 ' + ALL_SWITCH_KEYS.length + ' 个开关与内容宽度恢复默认';
        presetDefault.addEventListener('click', function (event) {
            event.stopPropagation();
            for (const k of Object.keys(DEFAULTS)) {
                if (k !== 'panelOpen') OPTIONS[k] = DEFAULTS[k];
            }
            saveOptions();
            apply(true);
            syncPanel();
        });

        const presetMinimal = document.createElement('button');
        presetMinimal.type = 'button';
        presetMinimal.className = 'zcv-preset zcv-preset-minimal';
        presetMinimal.textContent = '极简隐藏';
        presetMinimal.title = '开启全部纯隐藏开关，关闭点击收起/自动展开，保留居中、美化与防重叠修复';
        presetMinimal.addEventListener('click', function (event) {
            event.stopPropagation();
            for (const k of HIDE_ONLY_KEYS) OPTIONS[k] = true;
            for (const k of INTERACTION_OFF_KEYS) OPTIONS[k] = false;
            for (const k of PROTECTION_KEYS) OPTIONS[k] = true;
            saveOptions();
            apply(true);
            syncPanel();
        });

        const presetOff = document.createElement('button');
        presetOff.type = 'button';
        presetOff.className = 'zcv-preset';
        presetOff.textContent = '全部关闭';
        presetOff.title = '关闭全部 ' + ALL_SWITCH_KEYS.length + ' 个功能开关（面板保留）';
        presetOff.addEventListener('click', function (event) {
            event.stopPropagation();
            for (const key of ALL_SWITCH_KEYS) OPTIONS[key] = false;
            saveOptions();
            apply(true);
            syncPanel();
        });

        presets.appendChild(presetDefault);
        presets.appendChild(presetMinimal);
        presets.appendChild(presetOff);

        const searchWrap = document.createElement('div');
        searchWrap.className = 'zcv-search';
        searchWrap.innerHTML = ICON_SEARCH;
        const searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.placeholder = '搜索功能，如：直答 / 卡片 / 居中';
        searchInput.setAttribute('aria-label', '搜索功能开关');
        searchInput.addEventListener('input', function () {
            refreshPanelFilter();
        });
        searchInput.addEventListener('keydown', function (event) {
            if (event.key !== 'Escape') event.stopPropagation();
        });
        const clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'zcv-search-clear';
        clearBtn.textContent = '×';
        clearBtn.setAttribute('aria-label', '清除搜索');
        clearBtn.addEventListener('click', function (event) {
            event.stopPropagation();
            clearPanelSearch(panel, true);
        });
        searchWrap.appendChild(searchInput);
        searchWrap.appendChild(clearBtn);

        top.appendChild(presets);
        top.appendChild(searchWrap);

        const filterBar = document.createElement('div');
        filterBar.className = 'zcv-filter-bar';
        const filterCount = document.createElement('span');
        filterCount.className = 'zcv-filter-count';
        const filterReset = document.createElement('button');
        filterReset.type = 'button';
        filterReset.className = 'zcv-filter-reset';
        filterReset.textContent = '清除筛选';
        filterReset.addEventListener('click', function (event) {
            event.stopPropagation();
            clearPanelSearch(panel, true);
        });
        filterBar.appendChild(filterCount);
        filterBar.appendChild(filterReset);

        const body = document.createElement('div');
        body.className = 'zcv-body';
        FEATURE_GROUPS.forEach(function (group, gi) {
            const [groupTitle, items] = group;
            const groupEl = document.createElement('div');
            groupEl.className = 'zcv-group' + (groupOpen[gi] ? ' zcv-open' : '');
            groupEl.setAttribute('data-zcv-group', String(gi));

            const gBtn = document.createElement('button');
            gBtn.type = 'button';
            gBtn.className = 'zcv-group-btn';
            gBtn.setAttribute('aria-expanded', groupOpen[gi] ? 'true' : 'false');

            const gLeft = document.createElement('span');
            gLeft.className = 'zcv-group-left';
            const chevron = document.createElement('span');
            chevron.className = 'zcv-chevron';
            chevron.innerHTML = ICON_CHEVRON;
            const gName = document.createElement('span');
            gName.className = 'zcv-group-name';
            gName.textContent = groupTitle;
            gLeft.appendChild(chevron);
            gLeft.appendChild(gName);

            const badge = document.createElement('span');
            badge.className = 'zcv-badge';

            gBtn.appendChild(gLeft);
            gBtn.appendChild(badge);
            gBtn.addEventListener('click', function (event) {
                event.stopPropagation();
                const wasSearching = isSearchActive(panel);
                if (wasSearching) {
                    const input = panel.querySelector('.zcv-search input');
                    if (input) input.value = '';
                }
                groupOpen[gi] = !groupOpen[gi];
                saveGroupOpen();
                refreshPanelFilter();
            });

            const itemsWrap = document.createElement('div');
            itemsWrap.className = 'zcv-group-items';
            for (const [key, label] of items) {
                itemsWrap.appendChild(makeSwitchRow(key, label));
                if (key === 'centerContent') itemsWrap.appendChild(makeWidthRow());
            }

            groupEl.appendChild(gBtn);
            groupEl.appendChild(itemsWrap);
            body.appendChild(groupEl);
        });

        const emptyEl = document.createElement('div');
        emptyEl.className = 'zcv-empty';
        body.appendChild(emptyEl);

        const foot = document.createElement('div');
        foot.className = 'zcv-foot';
        const footTip = document.createElement('span');
        footTip.textContent = '点击面板外空白或按 Esc 关闭';
        const footCount = document.createElement('span');
        footCount.className = 'zcv-foot-count';
        foot.appendChild(footTip);
        foot.appendChild(footCount);

        panel.appendChild(head);
        panel.appendChild(top);
        panel.appendChild(filterBar);
        panel.appendChild(body);
        panel.appendChild(foot);

        host.appendChild(panel);
        syncPanel();
    }

    function redirectZhidaSearch() {
        if (!OPTIONS.hideZhida) return false;
        try {
            const url = new URL(location.href);
            if (url.pathname === '/search' && url.searchParams.get('type') === 'zhida') {
                url.searchParams.set('type', 'content');
                location.replace(url.href);
                return true;
            }
        } catch (e) {}
        return false;
    }

    const CARD_SELECTOR = '.SearchResult-Card, .TopstoryItem';
    let isProgrammaticAction = false;
    let suppressAutoExpand = false;
    let lastHrefForAutoExpand = location.href;

    function markedLoop(selector, attr, shouldHide, predicate, rootOnlyCards) {
        for (const el of document.querySelectorAll(selector)) {
            if (el.closest('#' + PANEL_ID) || el.id === TOGGLE_ID) continue;
            if (!shouldHide) {
                if (el.hasAttribute(attr)) {
                    el.removeAttribute(attr);
                    el.style.removeProperty('display');
                }
                continue;
            }
            const hit = predicate(el);
            if (hit) {
                if (!el.hasAttribute(attr)) el.setAttribute(attr, '1');
                if (el.style.getPropertyValue('display') !== 'none' || el.style.getPropertyPriority('display') !== 'important') {
                    el.style.setProperty('display', 'none', 'important');
                }
            } else if (el.hasAttribute(attr)) {
                el.removeAttribute(attr);
                el.style.removeProperty('display');
            }
        }
    }

    function hasSaltContent(el) {
        return !!(el.querySelector('.KfeCollection-PcCollegeCard-wrapper, .KfeCollection-PcCollegeCard') ||
            el.querySelector('a[href*="/kvip/"], a[href*="/market/paid_column"], a[href*="/market/content/"]'));
    }

    function isAdCard(card) {
        if (hasSaltContent(card)) return false;
        if (card.querySelector('[data-za-detail-view-path-module="Ad"]')) return true;
        if (card.querySelector('[class*="Pc-word-ads"]')) return true;
        if (card.getAttribute('data-za-detail-view-path-is_ad') === 'true' ||
            card.querySelector('[data-za-detail-view-path-is_ad="true"]')) return true;
        for (const b of card.querySelectorAll('span, div')) {
            if (b.children.length === 0 && b.textContent && b.textContent.trim() === '广告') return true;
        }
        return false;
    }

    function isUserCard(card) {
        if (card.querySelector('.AnswerItem, .ArticleItem, .PinItem, .ZvideoItem, a.TopicLink, a.ColumnLink')) return false;
        if (card.querySelector('.UserLink, [class*="UserItem"]')) return true;
        return !!card.querySelector('a[href*="/people/"]');
    }

    function isQuestionCard(card) {
        if (card.querySelector('.AnswerItem, .ArticleItem, .PinItem, .ZvideoItem, .UserLink')) return false;
        if (card.querySelector('.QuestionItem, [class*="QuestionCard"]')) return true;
        if (card.querySelector('a[href*="/answer/"]')) return false;
        for (const a of card.querySelectorAll('a[href*="/question/"]')) {
            const href = a.getAttribute('href') || '';
            if (/^(\/\/www\.zhihu\.com|https?:\/\/www\.zhihu\.com)?\/question\/\d+\/?([?#].*)?$/.test(href)) return true;
        }
        return false;
    }

    function isTopicOrCircleCard(card) {
        if (card.querySelector('a.TopicLink')) return true;
        if (card.querySelector('[class*="TopicItem"]') && !card.querySelector('.AnswerItem, .ArticleItem')) return true;
        if (!card.querySelector('.ContentItem') && /圈子简介[：:]|进入圈子/.test(card.textContent || '')) return true;
        return false;
    }

    function isVideoPinCard(card) {
        return !!(card.querySelector('.ZvideoItem, .PinItem') ||
            card.querySelector('a[href*="/zvideo/"], a[href*="/pin/"]'));
    }

    function isRendered(el) {
        if (!(el instanceof HTMLElement)) return false;
        if (!el.getClientRects().length) return false;
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return false;
        for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
            if (p.id === PANEL_ID || p.id === TOGGLE_ID) return false;
            const cs = window.getComputedStyle(p);
            if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        }
        return true;
    }

    function clearPageHeaderInline(ph) {
        for (const prop of ['left', 'right', 'width', 'max-width', 'margin-left', 'margin-right']) {
            ph.style.removeProperty(prop);
        }
        delete ph.dataset.zcvHeaderSynced;
    }

    function syncPageHeader(width) {
        const am = document.querySelector('.App-main');
        const targetW = (am && am.getBoundingClientRect().width > 200)
            ? am.getBoundingClientRect().width
            : Math.min(width, Math.max(0, window.innerWidth - 32));
        const targetX = (am && am.getBoundingClientRect().width > 200)
            ? am.getBoundingClientRect().left
            : Math.max(0, Math.round((window.innerWidth - targetW) / 2));
        for (const ph of document.querySelectorAll('.PageHeader')) {
            if (ph.querySelector('.SearchTabs') && OPTIONS.hideSearchTopTabs) {
                if (ph.dataset.zcvHeaderSynced === '1') clearPageHeaderInline(ph);
                continue;
            }
            if (!OPTIONS.centerContent) {
                if (ph.dataset.zcvHeaderSynced === '1') clearPageHeaderInline(ph);
                continue;
            }
            const offsetParent = ph.offsetParent || document.documentElement;
            const opLeft = offsetParent.getBoundingClientRect().left + (parseFloat(getComputedStyle(offsetParent).borderLeftWidth) || 0);
            const curLeftCss = parseFloat(window.getComputedStyle(ph).left) || 0;
            const curX = ph.getBoundingClientRect().left;
            let desiredCssLeft;
            if (window.getComputedStyle(ph).position === 'fixed') {
                desiredCssLeft = targetX;
            } else {
                desiredCssLeft = (targetX - opLeft) + curLeftCss;
            }
            const curInlineLeft = parseFloat(ph.style.getPropertyValue('left'));
            const wantW = Math.round(targetW);
            const alreadyOk = ph.dataset.zcvHeaderSynced === '1' &&
                Math.abs(ph.getBoundingClientRect().width - wantW) <= 1 &&
                Math.abs(curX - targetX) <= 1 &&
                !isNaN(curInlineLeft) &&
                Math.abs(curInlineLeft - desiredCssLeft) <= 1;
            if (!alreadyOk) {
                ph.style.setProperty('left', Math.round(desiredCssLeft) + 'px', 'important');
                ph.style.setProperty('right', 'auto', 'important');
                ph.style.setProperty('width', wantW + 'px', 'important');
                ph.style.setProperty('max-width', wantW + 'px', 'important');
                ph.style.setProperty('margin-left', '0px', 'important');
                ph.style.setProperty('margin-right', '0px', 'important');
                ph.dataset.zcvHeaderSynced = '1';
            }
        }
        for (const w of document.querySelectorAll('[data-zcv-tabs-wrap]')) w.removeAttribute('data-zcv-tabs-wrap');
        if (OPTIONS.hideSearchTopTabs) {
            for (const st of document.querySelectorAll('.App-main div:has(> .SearchTabs.SearchTab-bottomShadow)')) {
                if (st.getAttribute('data-zcv-tabs-wrap') !== '1') st.setAttribute('data-zcv-tabs-wrap', '1');
            }
        }
    }

    function apply(force) {
        if (redirectZhidaSearch()) return;
        let style = document.getElementById(STYLE_ID);
        if (!style) {
            style = document.createElement('style');
            style.id = STYLE_ID;
            (document.head || document.documentElement).appendChild(style);
        }
        const rules = [];
        const width = OPTIONS.contentWidth || 1000;
        rules.push(`:root { --zhihu-clean-width: ${width}px; --zcv-page-bg: ${(OPTIONS.centerContent || OPTIONS.polishCards) ? 'var(--GBK10C, #f4f6f9)' : 'var(--GBK99A, #ffffff)'}; --zcv-header-bg: color-mix(in srgb, var(--GBK99A, #ffffff) 84%, transparent); }`);
        rules.push('[data-zcv-tabs-wrap] { display: none !important; }');

        if (OPTIONS.clickCollapseComment) {
            rules.push(`
                body .Comments-container,
                body .Comments-container p,
                body .Comments-container .CommentContent {
                    cursor: zoom-out !important;
                }
                body .Comments-container button,
                body .Comments-container a,
                body .Comments-container [role="button"] {
                    cursor: pointer !important;
                }
                body .Comments-container input,
                body .Comments-container textarea,
                body .Comments-container [contenteditable="true"] {
                    cursor: text !important;
                }
            `);
        }
        if (OPTIONS.fixExcerptOverlap) {
            rules.push(`
                body .RichContent.is-collapsed { padding-bottom: 0 !important; }
                body .RichContent.is-collapsed .RichContent-inner {
                    max-height: none !important;
                    overflow: visible !important;
                    margin-bottom: 0 !important;
                }
                body .RichContent.is-collapsed button.ContentItem-more {
                    position: static !important;
                    float: none !important;
                    margin-left: 4px !important;
                    margin-right: 0 !important;
                    margin-bottom: 0 !important;
                    transform: none !important;
                }
                body .RichContent.is-collapsed span:has(> button.ContentItem-more) {
                    position: static !important;
                    display: inline !important;
                    width: auto !important;
                    margin: 0 !important;
                }
            `);
        }
        if (OPTIONS.hideLeftNav) {
            rules.push(`
                [data-za-detail-view-path-module="SideBar"],
                .GlobalSideBar,
                .GlobalSideBar-nav,
                .GlobalSideBar-wrapper,
                .css-txb60n { display: none !important; }
            `);
        }
        if (OPTIONS.hideRightTrending) {
            rules.push(`
                .SearchSideBar,
                .TopstorySideBar,
                aside.SideBar,
                main > aside,
                .SearchMain > aside,
                .Topstory-container > .Topstory-sidebar,
                .css-t9zu9r > .css-14mwtba,
                .Topstory-container > .css-1o4togs,
                .Topstory-sidebar,
                .TopstorySideBar,
                .HotSearchCard,
                .RecommendedAuthorsCard { display: none !important; }
            `);
        }
        if (OPTIONS.hideQuestionSide) {
            rules.push(`
                .QuestionSideBar,
                .Question-sideColumn { display: none !important; }
            `);
        }
        if (OPTIONS.hideFooter) {
            rules.push(`
                footer,
                .css-2pfapc,
                [class*="GlobalFooter"],
                [class*="PageFooter"] { display: none !important; }
            `);
        }
        if (OPTIONS.hideHotTab) {
            rules.push(`
                header a[href="https://www.zhihu.com/hot"],
                header a[href^="https://www.zhihu.com/hot?"],
                header a[href="/hot"],
                .LeanAppHeaderBar a[href*="www.zhihu.com/hot"],
                .LeanAppHeaderBar a[href="/hot"],
                nav a[href*="www.zhihu.com/hot"],
                nav a[href="/hot"],
                [class*="Tabs"] a[href="https://www.zhihu.com/hot"],
                [class*="Tabs"] a[href="/hot"] { display: none !important; }
            `);
        }
        if (OPTIONS.hideFollowTab) {
            rules.push(`
                header a[href="https://www.zhihu.com/follow"],
                header a[href^="https://www.zhihu.com/follow?"],
                header a[href="/follow"],
                .LeanAppHeaderBar a[href*="www.zhihu.com/follow"],
                .LeanAppHeaderBar a[href="/follow"],
                nav a[href*="www.zhihu.com/follow"],
                nav a[href="/follow"] { display: none !important; }
            `);
        }
        if (OPTIONS.hideCreator) {
            rules.push(`
                .GlobalSideBar-creator,
                a[href="https://www.zhihu.com/creator"],
                a[href^="https://www.zhihu.com/creator?"],
                .AppHeader a[href*="/creator"],
                .LeanAppHeaderBar a[href*="/creator"] { display: none !important; }
            `);
        }
        if (OPTIONS.hideAskButton) {
            rules.push(`
                .SearchBar-askContainer,
                button.SearchBar-askButton { display: none !important; }
            `);
        }
        if (OPTIONS.hideKanshan) {
            rules.push(`
                .CornerButtonsGroup,
                .CornerButtons,
                .CornerAnimayedFlex,
                .KanshanCornerButton,
                .CornerButton,
                [aria-label="看山"],
                [data-tooltip="看山"] { display: none !important; }
            `);
        }
        if (OPTIONS.hideZhida) {
            rules.push(`
                .css-114cdez,
                .css-9x92ah:has([data-testid*="zhida"]),
                a[href*="type=zhida"]:not(.RichContent-EntityWord):not([href*="zhida_source=entity"]),
                li.Tabs-item:has(a[href*="type=zhida"]),
                a[href="https://zhida.zhihu.com"]:not(.RichContent-EntityWord),
                a[href="https://zhida.zhihu.com/"]:not(.RichContent-EntityWord),
                a[href^="https://zhida.zhihu.com/?"]:not(.RichContent-EntityWord),
                [data-testid="Button:ignore_entrance_btn"],
                [data-testid*="zhida"]:not(.RichContent-EntityWord),
                [data-tooltip*="知乎直答"],
                [data-tooltip*="知乎直达"],
                [aria-label*="知乎直答"],
                [aria-label*="知乎直达"],
                [class*="ZhidaEntry"],
                [class*="zhida-entry"],
                [class*="ZhidaGuide"],
                [class*="zhida-guide"] { display: none !important; }
            `);
        }
        if (OPTIONS.hideSearchTopTabs) {
            rules.push(`
                .SearchTabs,
                .PageHeader:has(.SearchTabs) { display: none !important; }
            `);
        }
        if (OPTIONS.hideSearchFilter) {
            rules.push(`
                .SearchTabs-customFilterEntry,
                .SearchFilter,
                .Search-container .FilterBar { display: none !important; }
            `);
        }
        if (OPTIONS.hideSearchWriteArea) {
            rules.push(`
                .SearchMain .WriteArea,
                .SearchMain .QuestionWriteArea,
                .Search-container .WriteArea,
                .SearchMain [class*="SearchBar-answer"] { display: none !important; }
            `);
        }
        if (OPTIONS.hideWriteArea) {
            rules.push(`
                .Topstory-mainColumn .WriteArea { display: none !important; }
            `);
        }

        rules.push(`:root { --zhihu-clean-width: ${width}px; --zcv-page-bg: ${(OPTIONS.centerContent || OPTIONS.polishCards) ? 'var(--GBK10C, #f4f6f9)' : 'var(--GBK99A, #ffffff)'}; --zcv-header-bg: color-mix(in srgb, var(--GBK99A, #ffffff) 84%, transparent); }`);
        if (OPTIONS.centerContent) {
            rules.push(`
                .css-lyu0oi {
                    padding-left: 0 !important;
                    margin-left: 0 !important;
                }
                .css-t9zu9r {
                    display: flex !important;
                    justify-content: center !important;
                    align-items: flex-start !important;
                    width: 100vw !important;
                    max-width: 100vw !important;
                    flex: 1 1 100% !important;
                    margin-left: 0 !important;
                    margin-right: 0 !important;
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                }
                .css-t9zu9r > .css-12c3wuv,
                .App-main.css-12c3wuv {
                    width: min(var(--zhihu-clean-width), calc(100vw - 32px)) !important;
                    min-width: 0 !important;
                    max-width: min(var(--zhihu-clean-width), calc(100vw - 32px)) !important;
                    flex: 0 0 min(var(--zhihu-clean-width), calc(100vw - 32px)) !important;
                    margin-left: auto !important;
                    margin-right: auto !important;
                }
                .App-main:not(.css-12c3wuv) {
                    width: 100% !important;
                    max-width: 100% !important;
                    margin-left: 0 !important;
                    margin-right: 0 !important;
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                }
                .App-main > div,
                .QuestionPage,
                .QuestionPage > div,
                .Topstory,
                .Topstory-container,
                .TopstoryMain,
                .Search-container,
                .Search-container > .css-o5zz3x,
                .App-main > div > .css-o5zz3x {
                    width: 100% !important;
                    max-width: 100% !important;
                    margin-left: 0 !important;
                    margin-right: 0 !important;
                }
                .Search-container > .css-o5zz3x,
                .App-main > div > .css-o5zz3x {
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                    flex: 1 1 100% !important;
                }
                .SearchMain, .SearchSections, .SearchCorrection, .css-o5zz3x {
                    --container-main-column-width: 100% !important;
                    width: 100% !important;
                    max-width: 100% !important;
                }
                .SearchResult-Card { max-width: 100% !important; }
                .Topstory-container { display: flex !important; justify-content: center !important; }
                .Topstory-mainColumn {
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                    width: 100% !important;
                    max-width: none !important;
                    flex: 1 1 auto !important;
                    margin-left: 0 !important;
                    margin-right: 0 !important;
                }
                .Topstory-mainColumn .WriteArea,
                .Topstory-mainColumn .Topstory-mainColumnCard,
                .Topstory-mainColumn .Topstory-content,
                .Topstory-mainColumn .Topstory-recommend,
                .Topstory-mainColumn .ListShortcut,
                .Topstory-mainColumn .Card.TopstoryItem,
                .Topstory-mainColumn .Feed {
                    width: 100% !important;
                    max-width: 100% !important;
                }
                div:has(> .Question-mainColumn) {
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                    margin-left: 0 !important;
                    margin-right: 0 !important;
                    width: 100% !important;
                    max-width: 100% !important;
                    flex: 1 1 auto !important;
                }
                .Question-mainColumn {
                    width: 100% !important;
                    max-width: 100% !important;
                    flex: 1 1 auto !important;
                    margin-left: 0 !important;
                    margin-right: 0 !important;
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                }
                .Topstory-container > .css-1o4togs { flex: 0 0 320px !important; }
            `);
        }

        if (OPTIONS.centerContent || OPTIONS.polishCards) {
            rules.push(`
                html body {
                    background-color: var(--zcv-page-bg) !important;
                }
            `);
        }

        if (OPTIONS.polishCards) {
            rules.push(`
                body header.LeanAppHeaderBar,
                body .AppHeader {
                    background-color: var(--zcv-header-bg) !important;
                    backdrop-filter: blur(12px) saturate(1.4) !important;
                    -webkit-backdrop-filter: blur(12px) saturate(1.4) !important;
                    border-bottom: 1px solid var(--GBK09A, #e5e6eb) !important;
                    box-shadow: 0 1px 6px rgba(0, 0, 0, 0.03) !important;
                }
                html[data-theme="dark"] body header.LeanAppHeaderBar,
                html[data-theme="dark"] body .AppHeader {
                    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35) !important;
                }
                body header.LeanAppHeaderBar a.css-1o6wncp,
                body header.LeanAppHeaderBar nav a,
                body header.LeanAppHeaderBar button.css-f8uegh,
                body header.LeanAppHeaderBar a.css-f8uegh {
                    color: var(--GBK04A, #535861) !important;
                }
                body header.LeanAppHeaderBar a.css-1o6wncp.is-active,
                body header.LeanAppHeaderBar a.css-1o6wncp:hover,
                body header.LeanAppHeaderBar nav a:hover,
                body header.LeanAppHeaderBar button.css-f8uegh:hover {
                    color: var(--MapInfo, #1772f6) !important;
                }
                html[data-theme="dark"] body header.LeanAppHeaderBar a.css-1o6wncp,
                html[data-theme="dark"] body header.LeanAppHeaderBar nav a,
                html[data-theme="dark"] body header.LeanAppHeaderBar button.css-f8uegh,
                html[data-theme="dark"] body header.LeanAppHeaderBar a.css-f8uegh,
                html[data-theme="dark"] body .SearchTabs a,
                html[data-theme="dark"] body .SearchTabs-customFilterEntry {
                    color: var(--GBK04A, #c2c6cf) !important;
                }
                html[data-theme="dark"] body .SearchTabs a.Tabs-link.is-active,
                html[data-theme="dark"] body .SearchTabs a.is-active,
                html[data-theme="dark"] body .PageHeader:has(.SearchTabs) a.is-active {
                    color: var(--MapInfo, #558eff) !important;
                }
                html[data-theme="dark"] body .SearchTabs {
                    background-color: var(--GBK99A, #191b1f) !important;
                }
                body header.LeanAppHeaderBar .SearchBar-input {
                    background-color: color-mix(in srgb, var(--GBK09B, #f3f4f6) 75%, var(--GBK99A, #ffffff)) !important;
                    border: 1px solid var(--GBK09A, #e5e6eb) !important;
                    border-radius: 8px !important;
                    box-shadow: none !important;
                    transition: background-color .2s ease, border-color .2s ease !important;
                }
                body header.LeanAppHeaderBar .SearchBar-input:focus-within {
                    background-color: var(--GBK99A, #ffffff) !important;
                    border-color: var(--MapInfo, #1772f6) !important;
                }
                body header.LeanAppHeaderBar .SearchBar-input input {
                    color: var(--GBK02A, #191b1f) !important;
                    background: transparent !important;
                }
                body header.LeanAppHeaderBar .SearchBar-searchButton,
                body header.LeanAppHeaderBar .SimpleSearchBar-solidSearchButton {
                    color: var(--GBK04A, #535861) !important;
                    background-color: transparent !important;
                }
                body header.LeanAppHeaderBar .SearchBar-searchButton svg,
                body header.LeanAppHeaderBar .SimpleSearchBar-solidSearchButton svg {
                    color: var(--GBK04A, #535861) !important;
                }
                html[data-theme="dark"] body aside a,
                html[data-theme="dark"] body .GlobalSideBar a,
                html[data-theme="dark"] body .css-txb60n a {
                    color: var(--GBK04A, #c2c6cf) !important;
                }
                html[data-theme="dark"] body aside a:hover {
                    color: var(--GBK02A, #ffffff) !important;
                }

                body .Topstory-mainColumnCard {
                    background: transparent !important;
                    background-color: transparent !important;
                    border: none !important;
                    border-radius: 0 !important;
                    box-shadow: none !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    overflow: visible !important;
                }
                body .Card.SearchResult-Card,
                body .Card.TopstoryItem {
                    border-radius: 10px !important;
                    margin: 0 0 12px 0 !important;
                    border: 1px solid var(--GBK09A, #ebeced) !important;
                    background-color: var(--GBK99A, #ffffff) !important;
                    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03), 0 4px 12px rgba(0, 0, 0, 0.03) !important;
                    overflow: hidden !important;
                    transition: box-shadow .2s ease, border-color .2s ease !important;
                    box-sizing: border-box !important;
                }
                body .Card.SearchResult-Card {
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                }
                body .TopstoryItem,
                body .Card.TopstoryItem {
                    padding: 20px 24px 18px !important;
                }
                body .Card.TopstoryItem .Feed,
                body .TopstoryItem .Feed,
                body .Card.TopstoryItem .ContentItem,
                body .TopstoryItem .ContentItem {
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                    margin-left: 0 !important;
                    margin-right: 0 !important;
                }
                body .SearchMain .ListShortcut,
                body .SearchMain .List,
                body .SearchMain .List > div:not(.List-item),
                body .SearchResult-Card > div {
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                    margin-left: 0 !important;
                    margin-right: 0 !important;
                    border-left: none !important;
                    max-width: 100% !important;
                    box-sizing: border-box !important;
                }
                body .SearchMain .List-item {
                    padding-top: 0 !important;
                    padding-bottom: 0 !important;
                    border: none !important;
                    background: transparent !important;
                }
                body .SearchResult-Card > .List-item:not(.List-item .List-item),
                body .SearchResult-Card > div > .List-item:not(.List-item .List-item) {
                    padding: 20px 24px 16px !important;
                    background: transparent !important;
                    border: none !important;
                }
                body .SearchResult-Card > div:not(:has(> .List-item)):not(:has(> .KfeCollection-PcCollegeCard-wrapper)) > .ContentItem {
                    padding-left: 24px !important;
                    padding-right: 24px !important;
                }
                html[data-theme="dark"] body .Card.SearchResult-Card,
                html[data-theme="dark"] body .Card.TopstoryItem,
                html[data-theme="dark"] body .SearchResult-Card {
                    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.28) !important;
                }
                body .Card.SearchResult-Card:hover,
                body .Card.TopstoryItem:hover,
                body .SearchResult-Card:hover {
                    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08) !important;
                }
                html[data-theme="dark"] body .Card.SearchResult-Card:hover,
                html[data-theme="dark"] body .Card.TopstoryItem:hover,
                html[data-theme="dark"] body .SearchResult-Card:hover {
                    border-color: rgba(255, 255, 255, 0.16) !important;
                }

                body .Card.HotLanding {
                    padding: 0 !important;
                    margin: 0 0 14px 0 !important;
                    border: 1px solid var(--GBK09A, #ebeced) !important;
                    border-radius: 10px !important;
                    background-color: var(--GBK99A, #ffffff) !important;
                    overflow: hidden !important;
                    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03), 0 4px 12px rgba(0, 0, 0, 0.03) !important;
                    position: relative !important;
                    box-sizing: border-box !important;
                }
                body .HotLanding > .List-item {
                    padding: 20px 24px 16px !important;
                    margin: 0 !important;
                    border: none !important;
                    background: transparent !important;
                }
                body .HotLanding .css-15owl46 {
                    margin: -20px -24px 0 !important;
                    padding: 20px 24px 18px !important;
                    border-radius: 10px 10px 0 0 !important;
                    background: linear-gradient(135deg, color-mix(in srgb, var(--MapInfo, #1772f6) 9%, var(--GBK99A, #ffffff)), var(--GBK99A, #ffffff)) !important;
                    position: relative !important;
                    width: auto !important;
                }
                body .HotLanding .css-9dohy0 {
                    display: none !important;
                }
                body .HotLanding .css-1tzednl {
                    background: transparent !important;
                    background-color: transparent !important;
                    margin-top: 12px !important;
                    height: auto !important;
                    border-radius: 8px !important;
                }
                body .HotLanding .css-1tzednl,
                body .HotLanding .css-ef95jr,
                body .HotLanding .HotLanding-title {
                    color: var(--GBK02A, #191b1f) !important;
                }
                body .HotLanding-contentList {
                    background: transparent !important;
                    background-color: transparent !important;
                    margin: 14px -24px -16px !important;
                    padding: 8px 24px 16px !important;
                    border-top: 1px solid var(--GBK09A, #ebeced) !important;
                    border-radius: 0 !important;
                }
                body .HotLanding-ListTitle {
                    padding: 4px 0 6px !important;
                    color: var(--GBK06A, #9196a1) !important;
                    font-size: 12px !important;
                }
                body .HotLanding .HotLanding-contentWrapper {
                    margin-top: 0 !important;
                    margin-bottom: 0 !important;
                    padding: 0 !important;
                }
                body .HotLanding .HotLanding-subItem,
                body .HotLanding .HotLanding-contentItem > div:not(.HotLanding-content) {
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                    margin-left: 0 !important;
                    margin-right: 0 !important;
                    border-left: none !important;
                }
                body .HotLanding .HotLanding-contentItem > div {
                    padding-left: 0 !important;
                    margin-left: 0 !important;
                    border-left: none !important;
                }
                body .HotLanding .HotLanding-content,
                body .HotLanding .HotLanding-contentWrapper > div {
                    padding-left: 0 !important;
                    margin-left: 0 !important;
                    border-left: none !important;
                }
                body .HotLanding .Card.SearchResult-Card.AnswerItem-hotLanding {
                    width: 100% !important;
                    margin: 0 !important;
                    border-radius: 8px !important;
                    border: none !important;
                    background-color: transparent !important;
                    box-shadow: none !important;
                    padding-top: 0 !important;
                }
                body .HotLanding .HotLanding-subItem,
                body .HotLanding .HotLanding-subItem > div {
                    padding-top: 0 !important;
                    padding-bottom: 0 !important;
                    margin: 0 !important;
                    border: none !important;
                    background: transparent !important;
                }
                body .HotLanding .HotLanding-contentItem {
                    border-bottom: none !important;
                    padding: 0 0 10px 0 !important;
                    margin: 0 0 10px 0 !important;
                }
                body .HotLanding .HotLanding-contentItem:last-child {
                    padding-bottom: 0 !important;
                    margin-bottom: 0 !important;
                }
                html[data-theme="dark"] body .HotLanding .css-15owl46 {
                    background: linear-gradient(135deg, rgba(85, 142, 255, 0.13), rgba(85, 142, 255, 0.04)) !important;
                }
                body .HotLanding .HotLanding-contentItem {
                    border-bottom: 1px solid var(--GBK09A, #ebeced) !important;
                    padding: 10px 0 12px !important;
                    margin: 0 !important;
                }
                body .HotLanding .HotLanding-contentItem:last-child {
                    border-bottom: none !important;
                    padding-bottom: 0 !important;
                }

                body .App-main div:has(> .SearchTabs.SearchTab-bottomShadow) {
                    width: 100% !important;
                    max-width: 100% !important;
                    background: transparent !important;
                    margin-left: 0 !important;
                    margin-right: 0 !important;
                    box-shadow: none !important;
                    border: none !important;
                    border-radius: 10px !important;
                    overflow: visible !important;
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                    box-sizing: border-box !important;
                }
                body .SearchTabs.SearchTab-bottomShadow {
                    width: 100% !important;
                    max-width: 100% !important;
                    margin: 0 0 12px 0 !important;
                    background-color: var(--GBK99A, #ffffff) !important;
                    border: 1px solid var(--GBK09A, #ebeced) !important;
                    border-radius: 10px !important;
                    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03), 0 4px 12px rgba(0, 0, 0, 0.03) !important;
                    padding: 0 18px !important;
                    box-sizing: border-box !important;
                    overflow: hidden !important;
                }
                html[data-theme="dark"] body .SearchTabs.SearchTab-bottomShadow {
                    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.28) !important;
                }
                body .SearchTabs .SearchTabs-inner {
                    width: 100% !important;
                    margin: 0 !important;
                    padding: 0 !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: space-between !important;
                    box-sizing: border-box !important;
                    min-width: 0 !important;
                    height: 50px !important;
                }
                body .SearchTabs .SearchTabs-actions {
                    flex: 1 1 auto !important;
                    width: auto !important;
                    justify-content: space-between !important;
                    gap: 16px !important;
                    min-width: 0 !important;
                    height: 100% !important;
                }
                body .SearchTabs .Tabs {
                    margin-right: 0 !important;
                    flex-wrap: nowrap !important;
                    overflow-x: auto !important;
                    scrollbar-width: none !important;
                    height: 100% !important;
                    align-items: center !important;
                }
                body .SearchTabs .SearchTabs-searchBarContainer,
                body .SearchTabs .SearchTabs-profile {
                    display: none !important;
                }
                body .SearchTabs .SearchTabs-customFilterEntry {
                    flex: 0 0 auto !important;
                    margin-left: auto !important;
                    margin-right: 0 !important;
                    padding-left: 14px !important;
                    border-left: 1px solid var(--GBK09A, #ebeced) !important;
                }

                body .PageHeader:not(:has(.SearchTabs)) {
                    background: transparent !important;
                    border: none !important;
                    box-shadow: none !important;
                    margin: 0 !important;
                    border-radius: 0 !important;
                    box-sizing: border-box !important;
                }
                body .PageHeader:not(:has(.SearchTabs)) > div {
                    background: transparent !important;
                    padding-left: 92px !important;
                    padding-right: 0 !important;
                    justify-content: space-between !important;
                    box-sizing: border-box !important;
                    display: flex !important;
                    align-items: center !important;
                    width: 100% !important;
                    height: 58px !important;
                }
                body .PageHeader:not(:has(.SearchTabs)) > div > div:first-child {
                    flex: 1 1 auto !important;
                    min-width: 0 !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                    white-space: nowrap !important;
                }
                body .PageHeader:not(:has(.SearchTabs)) h1 {
                    font-size: 15px !important;
                    font-weight: 600 !important;
                    line-height: 24px !important;
                    margin: 0 !important;
                    color: var(--GBK02A, #191b1f) !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                    white-space: nowrap !important;
                }
                body .PageHeader:not(:has(.SearchTabs)) > div > div:nth-child(2) {
                    display: flex !important;
                    align-items: center !important;
                    gap: 12px !important;
                    flex: 0 0 auto !important;
                    margin-left: 24px !important;
                    margin-right: 8px !important;
                    width: auto !important;
                }
                body .PageHeader:not(:has(.SearchTabs)) > div > div:nth-child(2) .Button {
                    margin: 0 !important;
                }
                html[data-theme="dark"] body .PageHeader:not(:has(.SearchTabs)) .Button {
                    background-color: var(--GBK99A, #191b1f) !important;
                    color: var(--GBK02A, #ffffff) !important;
                    border-color: var(--GBK09A, #282b30) !important;
                }
                body .PageHeader:has(.SearchTabs) {
                    background: transparent !important;
                    border: none !important;
                    border-bottom: 1px solid var(--GBK09A, #ebeced) !important;
                    box-shadow: none !important;
                    padding: 0 !important;
                    margin: 0 !important;
                    border-radius: 0 !important;
                    box-sizing: border-box !important;
                }
                body .PageHeader:has(.SearchTabs) > div,
                body .PageHeader:has(.SearchTabs) .SearchTabs,
                body .PageHeader:has(.SearchTabs) .SearchTabs.isLogin {
                    background: transparent !important;
                    border: none !important;
                    box-shadow: none !important;
                    margin: 0 !important;
                    border-radius: 0 !important;
                    width: 100% !important;
                    height: 100% !important;
                    box-sizing: border-box !important;
                }

                body .QuestionPage > div:has(h1):not(:has(.Question-mainColumn)),
                body .QuestionHeader {
                    border-radius: 10px !important;
                    border: 1px solid var(--GBK09A, #ebeced) !important;
                    background-color: var(--GBK99A, #ffffff) !important;
                    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03), 0 4px 12px rgba(0, 0, 0, 0.03) !important;
                    overflow: hidden !important;
                    padding: 22px 24px 20px !important;
                    margin: 0 0 14px 0 !important;
                    min-width: 0 !important;
                    box-sizing: border-box !important;
                }
                body .QuestionPage > div:has(h1):not(:has(.Question-mainColumn)) > div,
                body .QuestionPage > div:has(h1):not(:has(.Question-mainColumn)) h1 {
                    padding-left: 0 !important;
                    margin-left: 0 !important;
                    max-width: 100% !important;
                }
                body .Question-mainColumn {
                    border-radius: 10px !important;
                    border: 1px solid var(--GBK09A, #ebeced) !important;
                    background-color: var(--GBK99A, #ffffff) !important;
                    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03), 0 4px 12px rgba(0, 0, 0, 0.03) !important;
                    overflow: hidden !important;
                    box-sizing: border-box !important;
                }
                html[data-theme="dark"] body .QuestionPage > div:has(h1):not(:has(.Question-mainColumn)),
                html[data-theme="dark"] body .Question-mainColumn,
                html[data-theme="dark"] body .Card.HotLanding {
                    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.28) !important;
                }
                body .Question-mainColumn .Card.AnswersNavWrapper,
                body .Question-mainColumn > .Card {
                    border: none !important;
                    border-radius: 0 !important;
                    background: transparent !important;
                    box-shadow: none !important;
                    margin: 0 !important;
                    overflow: visible !important;
                }
                body .Question-mainColumn .AnswersNavWrapper {
                    border-bottom: 1px solid var(--GBK09A, #ebeced) !important;
                    padding-left: 24px !important;
                    padding-right: 24px !important;
                }
                body .Question-mainColumn .List-item {
                    padding: 20px 24px 16px !important;
                    border-bottom: 1px solid var(--GBK09A, #ebeced) !important;
                    border-left: none !important;
                    border-top: none !important;
                    border-right: none !important;
                    margin: 0 !important;
                    background: transparent !important;
                }
                body .Question-mainColumn .List-item:last-child {
                    border-bottom: none !important;
                }
                body .Question-mainColumn .ContentItem-actions {
                    padding-left: 0 !important;
                    border-left: none !important;
                }

                html[data-theme="dark"] body .PageHeader:not(:has(.SearchTabs)),
                html[data-theme="dark"] body .PageHeader:not(:has(.SearchTabs)) .Button--plain {
                    background-color: transparent !important;
                }
            `);
            if (OPTIONS.centerContent) {
                rules.push(`
                    body header.LeanAppHeaderBar > div:first-child,
                    body .AppHeader > div:first-child {
                        width: min(var(--zhihu-clean-width), calc(100vw - 32px)) !important;
                        max-width: none !important;
                        margin-left: auto !important;
                        margin-right: auto !important;
                        padding-left: 0 !important;
                        padding-right: 0 !important;
                        box-sizing: border-box !important;
                        display: flex !important;
                        align-items: center !important;
                    }
                    body header.LeanAppHeaderBar > div:first-child > a:first-child {
                        left: 0 !important;
                    }
                    body header.LeanAppHeaderBar > div:first-child > div:nth-of-type(1) {
                        flex: 1 1 auto !important;
                        margin-left: 88px !important;
                        margin-right: 20px !important;
                        min-width: 0 !important;
                        width: auto !important;
                    }
                    body header.LeanAppHeaderBar > div:first-child > div:nth-of-type(1) > div {
                        width: 100% !important;
                        max-width: 100% !important;
                        min-width: 0 !important;
                        justify-content: space-between !important;
                    }
                    body header.LeanAppHeaderBar > div:first-child > div:nth-of-type(1) .SearchBar {
                        width: auto !important;
                        flex: 1 1 320px !important;
                        max-width: 460px !important;
                        min-width: 200px !important;
                    }
                    body header.LeanAppHeaderBar > div:first-child > div:nth-of-type(1) .SearchBar-input {
                        width: 100% !important;
                        min-width: 0 !important;
                    }
                    body header.LeanAppHeaderBar > div:first-child > div:nth-of-type(1) .SearchBar-askContainer {
                        flex: 0 0 auto !important;
                        margin-left: 10px !important;
                    }
                    body header.LeanAppHeaderBar > div:first-child > div:last-child:not(:has(.PageHeader)) {
                        position: static !important;
                        left: auto !important;
                        right: auto !important;
                        width: auto !important;
                        flex: 0 0 auto !important;
                        display: flex !important;
                        align-items: center !important;
                    }
                    body header.LeanAppHeaderBar > div:first-child > div:has(.PageHeader) {
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        height: 58px !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        pointer-events: none !important;
                    }
                    body header.LeanAppHeaderBar > div:first-child > div:has(.PageHeader) .PageHeader,
                    body header.LeanAppHeaderBar > div:first-child > div:has(.PageHeader) .PageHeader * {
                        pointer-events: auto !important;
                    }
                `);
            }
        }

        const nextRules = rules.join('\n');
        if (force || nextRules !== lastRules) {
            style.textContent = nextRules;
            lastRules = nextRules;
        }

        markedLoop(CARD_SELECTOR, 'data-zcv-ad', OPTIONS.hideAd, isAdCard);
        markedLoop(CARD_SELECTOR, 'data-zcv-related', OPTIONS.hideRelatedSearch, function (card) {
            return card.classList.contains('RelevantQuery') || !!card.querySelector('.RelevantQuery');
        });
        markedLoop(CARD_SELECTOR, 'data-zcv-user-card', OPTIONS.hideUserCard, isUserCard);
        markedLoop(CARD_SELECTOR, 'data-zcv-salt-card', OPTIONS.hideSaltCard, function (card) {
            return hasSaltContent(card) || /盐选专栏/.test(card.textContent || '');
        });
        markedLoop(CARD_SELECTOR, 'data-zcv-article-card', OPTIONS.hideArticleCard, function (card) {
            return !!(card.querySelector('.ArticleItem') || card.querySelector('a[href*="zhuanlan.zhihu.com/p/"]'));
        });
        markedLoop(CARD_SELECTOR, 'data-zcv-vp-card', OPTIONS.hideVideoPinCard, isVideoPinCard);
        markedLoop(CARD_SELECTOR, 'data-zcv-q-card', OPTIONS.hideQuestionCard, isQuestionCard);
        markedLoop(CARD_SELECTOR, 'data-zcv-topic-card', OPTIONS.hideTopicCard, isTopicOrCircleCard);

        markedLoop('.css-9x92ah', 'data-zcv-zhida-card', OPTIONS.hideZhida, function (block) {
            return !!block.querySelector('[data-testid*="zhida"]');
        });

        markedLoop('aside, [role="complementary"]', 'data-zcv-aside', OPTIONS.hideLeftNav || OPTIONS.hideRightTrending, function (el) {
            const text = (el.textContent || '').slice(0, 500);
            const leftHit = OPTIONS.hideLeftNav && /首页[\s\S]*专栏[\s\S]*圈子[\s\S]*直答/.test(text) &&
                !!el.querySelector('a[href*="zhuanlan"], a[href*="/hot"], a[href*="zhida"]');
            const rightHit = OPTIONS.hideRightTrending && /大家都在搜/.test(text);
            return leftHit || rightHit;
        });

        markedLoop('li', 'data-zcv-zhida-li', OPTIONS.hideZhida, function (li) {
            const directA = li.querySelector(':scope > a[href="https://zhida.zhihu.com/"], :scope > a[href="https://zhida.zhihu.com"]');
            if (!directA || directA.classList.contains('RichContent-EntityWord')) return false;
            return (li.textContent || '').trim().replace(/\s+/g, '').length <= 6;
        });
        markedLoop('a[href="https://zhida.zhihu.com/"]:not(.RichContent-EntityWord), a[href="https://zhida.zhihu.com"]:not(.RichContent-EntityWord)', 'data-zcv-zhida-a', OPTIONS.hideZhida, function (a) {
            if (a.closest('li[data-zcv-zhida-li]')) return false;
            return (a.textContent || '').trim().length <= 8;
        });

        syncPageHeader(width);

        if (location.href !== lastHrefForAutoExpand) {
            lastHrefForAutoExpand = location.href;
            suppressAutoExpand = false;
        }
        if (OPTIONS.autoExpandExcerpt && !suppressAutoExpand) {
            if (!isProgrammaticAction) {
                isProgrammaticAction = true;
                try {
                    const buttons = document.querySelectorAll('.RichContent.is-collapsed button.ContentItem-more');
                    let expanded = 0;
                    for (const btn of buttons) {
                        if (expanded >= 20) break;
                        if (btn.dataset.zcvExpanded) continue;
                        btn.dataset.zcvExpanded = '1';
                        try { btn.click(); } catch (e) {}
                        expanded++;
                    }
                } finally {
                    isProgrammaticAction = false;
                }
            }
        }
    }

    function isBlankSide(event) {
        if (!OPTIONS.blankCollapse || isProgrammaticAction) return false;
        if (event.clientX === 0 && event.clientY === 0) return false;
        if (!Number.isFinite(event.clientX)) return false;
        const target = event.target;
        if (!(target instanceof Element)) return false;
        if (target.closest('#' + PANEL_ID + ', #' + TOGGLE_ID)) return false;
        if (target.closest('button, a, input, textarea, select, label, [role="button"]')) return false;
        const width = window.innerWidth;
        if (width <= 900) return false;
        const margin = Math.max((width - (OPTIONS.contentWidth || 1000)) / 2, 40);
        return event.clientX >= 0 && (event.clientX < margin || event.clientX > (width - margin));
    }

    function cleanBtnText(el) {
        return (el.textContent || '').replace(/[\u200b\u200c\u200d\ufeff]/g, '').trim();
    }

    function collapseVisibleAnswer() {
        if (isProgrammaticAction) return 0;
        isProgrammaticAction = true;
        let clicked = 0;
        try {
            const candidates = new Set();
            for (const el of document.querySelectorAll('button[data-zop-retract-question], button.ContentItem-rightButton, button.css-mwt3lq, button, [role="button"]')) {
                candidates.add(el);
            }
            for (const el of candidates) {
                if (!isRendered(el)) continue;
                const rect = el.getBoundingClientRect();
                const text = cleanBtnText(el);
                const aria = el.getAttribute('aria-label') || '';
                const isCollapse = text === '收起' || text === '收起回答' || /收起$/.test(text) && text.length <= 6 ||
                    aria === '收起' || aria === '收起回答';
                if (!isCollapse || /展开/.test(text)) continue;
                el.click();
                clicked++;
            }
        } finally {
            isProgrammaticAction = false;
        }
        return clicked;
    }

    document.addEventListener('click', function (event) {
        if (isProgrammaticAction) return;
        if (OPTIONS.panelOpen) {
            const target = event.target;
            if (target instanceof Element && !target.closest('#' + PANEL_ID + ', #' + TOGGLE_ID)) {
                setPanelOpen(false);
            }
            return;
        }
        if (isBlankSide(event)) collapseVisibleAnswer();
        if (isClickForCommentCollapse(event)) collapseOpenComments();
    }, false);

    function isInteractiveInComments(el) {
        return !!(el && el.closest('button, a, input, textarea, select, label, [role="button"], [contenteditable="true"], .Pagination, .Comments-container-loading'));
    }

    function isClickForCommentCollapse(event) {
        if (!OPTIONS.clickCollapseComment || isProgrammaticAction) return false;
        if (event.clientX === 0 && event.clientY === 0) return false;
        if (!Number.isFinite(event.clientX)) return false;
        const target = event.target;
        if (!(target instanceof Element)) return false;
        if (target.closest('#' + PANEL_ID + ', #' + TOGGLE_ID)) return false;
        if (target.closest('.Comments-container') && !isInteractiveInComments(target)) {
            return true;
        }
        if (target.closest('button, a, input, textarea, select, label, [role="button"]')) return false;
        const width = window.innerWidth;
        if (width <= 900) return false;
        const margin = Math.max((width - (OPTIONS.contentWidth || 1000)) / 2, 40);
        return event.clientX >= 0 && (event.clientX < margin || event.clientX > (width - margin));
    }

    function collapseOpenComments() {
        if (isProgrammaticAction) return 0;
        const btns = [];
        for (const el of document.querySelectorAll('button.ContentItem-action, button, [role="button"]')) {
            if (!isRendered(el)) continue;
            if (cleanBtnText(el) === '收起评论') btns.push(el);
        }
        if (!btns.length) return 0;
        isProgrammaticAction = true;
        let clicked = 0;
        try {
            for (const b of btns) {
                if (!isRendered(b)) continue;
                try { b.click(); clicked++; } catch (e) {}
            }
        } finally {
            isProgrammaticAction = false;
        }
        return clicked;
    }

    document.addEventListener('keydown', function (event) {
        if (event.key !== 'Escape' || !OPTIONS.panelOpen) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const panel = document.getElementById(PANEL_ID);
        const input = panel && panel.querySelector('.zcv-search input');
        if (input && input.value) {
            clearPanelSearch(panel, false);
            return;
        }
        setPanelOpen(false);
    }, true);

    apply(true);
    ensurePanel();
    observer = new MutationObserver(function () {
        if (observer) observer.disconnect();
        setTimeout(function () {
            apply(false);
            ensurePanel();
            if (observer) {
                observer.observe(document.documentElement, {
                    childList: true,
                    subtree: true,
                    characterData: true
                });
            }
        }, 400);
    });
    observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true
    });

    window.addEventListener('scroll', function () {
        if (!OPTIONS.centerContent) return;
        if (scrollHeaderTick) return;
        scrollHeaderTick = true;
        requestAnimationFrame(function () {
            scrollHeaderTick = false;
            syncPageHeader(OPTIONS.contentWidth || 1000);
        });
    }, { passive: true });
    window.addEventListener('resize', function () {
        syncPageHeader(OPTIONS.contentWidth || 1000);
    });
})();
