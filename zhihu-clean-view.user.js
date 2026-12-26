// ==UserScript==
// @name         知乎净界 / Zhihu Clean View
// @name:zh-CN   知乎净界
// @version      2.7.2
// @description  知乎界面净化：全功能独立开关面板，隐藏两侧栏/直答/广告/卡片/看山/热榜，可调主内容宽度并支持点击空白收起回答
// @match        *://www.zhihu.com/*
// @run-at       document-end
// ==/UserScript==

(function () {
    'use strict';

    const STYLE_ID = 'zhihu-hide-sides-style';
    const STORAGE_KEY = 'zhihu-hide-sides-options-v1';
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
        fixExcerptOverlap: true,
        blankCollapse: true,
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

    function saveOptions() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(OPTIONS));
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
            ['fixExcerptOverlap', '修复摘要与「阅读全文」重叠'],
            ['blankCollapse', '点击两侧空白收起回答'],
            ['autoExpandExcerpt', '自动展开全部「阅读全文」']
        ]]
    ];

    const PANEL_STYLE_ID = 'zhihu-hide-sides-panel-style';
    const TOGGLE_ID = 'zhihu-hide-sides-toggle';
    const PANEL_ID = 'zhihu-hide-sides-panel';

    let lastRules = '';
    let lastAutoExpand = false;
    let observer = null;

    function ensurePanelStyle() {
        if (document.getElementById(PANEL_STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = PANEL_STYLE_ID;
        style.textContent = `
            #${TOGGLE_ID} {
                position: fixed !important;
                left: 12px !important;
                bottom: 12px !important;
                z-index: 2147483646 !important;
                width: 34px !important;
                height: 34px !important;
                border-radius: 50% !important;
                border: 1px solid rgba(255,255,255,0.25) !important;
                background: rgba(30,30,30,0.88) !important;
                color: #fff !important;
                font-size: 17px !important;
                line-height: 32px !important;
                text-align: center !important;
                cursor: pointer !important;
                box-shadow: 0 2px 10px rgba(0,0,0,0.35) !important;
                user-select: none !important;
            }
            #${PANEL_ID} {
                position: fixed !important;
                left: 12px !important;
                bottom: 54px !important;
                z-index: 2147483646 !important;
                width: 268px !important;
                max-height: 78vh !important;
                display: none;
                flex-direction: column !important;
                border-radius: 8px !important;
                border: 1px solid rgba(255,255,255,0.2) !important;
                background: rgba(30,30,30,0.95) !important;
                color: #eee !important;
                font-size: 12px !important;
                box-shadow: 0 4px 16px rgba(0,0,0,0.45) !important;
                overflow: hidden !important;
                box-sizing: border-box !important;
            }
            #${PANEL_ID} .zcv-head {
                display: flex !important;
                align-items: center !important;
                justify-content: space-between !important;
                padding: 8px 10px !important;
                border-bottom: 1px solid rgba(255,255,255,0.12) !important;
                font-weight: 600 !important;
                font-size: 13px !important;
            }
            #${PANEL_ID} .zcv-actions {
                display: flex !important;
                gap: 6px !important;
                padding: 6px 10px !important;
                border-bottom: 1px solid rgba(255,255,255,0.1) !important;
            }
            #${PANEL_ID} .zcv-actions button,
            #${PANEL_ID} .zcv-close {
                background: rgba(255,255,255,0.08) !important;
                color: #eee !important;
                border: 1px solid rgba(255,255,255,0.16) !important;
                border-radius: 4px !important;
                font-size: 11px !important;
                padding: 2px 6px !important;
                cursor: pointer !important;
            }
            #${PANEL_ID} .zcv-actions button:hover,
            #${PANEL_ID} .zcv-close:hover {
                background: rgba(255,255,255,0.18) !important;
            }
            #${PANEL_ID} .zcv-body {
                overflow-y: auto !important;
                padding: 4px 10px 8px !important;
            }
            #${PANEL_ID} .zcv-group {
                margin: 8px 0 2px !important;
                color: #8ab4f8 !important;
                font-weight: 600 !important;
                font-size: 11px !important;
            }
            #${PANEL_ID} label.zcv-row {
                display: flex !important;
                align-items: center !important;
                gap: 7px !important;
                padding: 3px 0 !important;
                line-height: 1.35 !important;
                cursor: pointer !important;
                font-weight: 400 !important;
            }
            #${PANEL_ID} input[type="checkbox"] {
                margin: 0 !important;
                cursor: pointer !important;
                flex: 0 0 auto !important;
            }
            #${PANEL_ID} .zcv-width-row {
                display: flex !important;
                align-items: center !important;
                gap: 8px !important;
                padding: 5px 10px !important;
                border-top: 1px solid rgba(255,255,255,0.12) !important;
            }
            #${PANEL_ID} select {
                flex: 1 !important;
                background: #222 !important;
                color: #eee !important;
                border: 1px solid rgba(255,255,255,0.2) !important;
                border-radius: 4px !important;
                padding: 2px 4px !important;
                font-size: 12px !important;
            }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    function syncPanel() {
        for (const [, items] of FEATURE_GROUPS) {
            for (const [key] of items) {
                const input = document.getElementById(`${PANEL_ID}-${key}`);
                if (input) input.checked = !!OPTIONS[key];
            }
        }
        const widthSelect = document.getElementById(`${PANEL_ID}-contentWidth`);
        if (widthSelect) widthSelect.value = String(OPTIONS.contentWidth);
        const panel = document.getElementById(PANEL_ID);
        if (panel) {
            panel.style.setProperty('display', OPTIONS.panelOpen ? 'flex' : 'none', 'important');
        }
    }

    function togglePanel() {
        OPTIONS.panelOpen = !OPTIONS.panelOpen;
        saveOptions();
        syncPanel();
    }

    function ensurePanel() {
        ensurePanelStyle();
        if (document.getElementById(TOGGLE_ID)) {
            syncPanel();
            return;
        }
        const toggle = document.createElement('button');
        toggle.id = TOGGLE_ID;
        toggle.type = 'button';
        toggle.textContent = '⚙';
        toggle.title = '知乎净化设置';
        toggle.addEventListener('click', function (event) {
            event.stopPropagation();
            togglePanel();
        });

        const panel = document.createElement('div');
        panel.id = PANEL_ID;
        panel.addEventListener('click', function (event) {
            event.stopPropagation();
        });

        const head = document.createElement('div');
        head.className = 'zcv-head';
        const title = document.createElement('span');
        title.textContent = '知乎净界设置';
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'zcv-close';
        closeBtn.textContent = '收起';
        closeBtn.addEventListener('click', function () {
            OPTIONS.panelOpen = false;
            saveOptions();
            syncPanel();
        });
        head.appendChild(title);
        head.appendChild(closeBtn);

        const actions = document.createElement('div');
        actions.className = 'zcv-actions';
        const presets = [
            ['全选', () => {
                for (const [, items] of FEATURE_GROUPS) {
                    for (const [key] of items) OPTIONS[key] = true;
                }
            }],
            ['默认', () => {
                for (const [, items] of FEATURE_GROUPS) {
                    for (const [key] of items) OPTIONS[key] = DEFAULTS[key];
                }
                OPTIONS.contentWidth = DEFAULTS.contentWidth;
            }],
            ['全关', () => {
                for (const [, items] of FEATURE_GROUPS) {
                    for (const [key] of items) OPTIONS[key] = false;
                }
            }]
        ];
        for (const [label, fn] of presets) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = label;
            btn.addEventListener('click', function () {
                fn();
                saveOptions();
                apply(true);
                syncPanel();
            });
            actions.appendChild(btn);
        }

        const body = document.createElement('div');
        body.className = 'zcv-body';
        for (const [groupName, items] of FEATURE_GROUPS) {
            const groupEl = document.createElement('div');
            groupEl.className = 'zcv-group';
            groupEl.textContent = groupName;
            body.appendChild(groupEl);
            for (const [key, label] of items) {
                const row = document.createElement('label');
                row.className = 'zcv-row';
                const input = document.createElement('input');
                input.id = `${PANEL_ID}-${key}`;
                input.type = 'checkbox';
                input.checked = !!OPTIONS[key];
                input.addEventListener('change', function () {
                    OPTIONS[key] = input.checked;
                    saveOptions();
                    apply(true);
                });
                row.appendChild(input);
                row.appendChild(document.createTextNode(label));
                body.appendChild(row);
            }
        }

        const widthRow = document.createElement('div');
        widthRow.className = 'zcv-width-row';
        const widthLabel = document.createElement('span');
        widthLabel.textContent = '内容宽度';
        const select = document.createElement('select');
        select.id = `${PANEL_ID}-contentWidth`;
        for (const w of VALID_WIDTHS) {
            const opt = document.createElement('option');
            opt.value = String(w);
            opt.textContent = w + ' px' + (w === 1000 ? '（默认）' : '');
            select.appendChild(opt);
        }
        select.value = String(OPTIONS.contentWidth);
        select.addEventListener('change', function () {
            const w = parseInt(select.value, 10);
            if (VALID_WIDTHS.includes(w)) {
                OPTIONS.contentWidth = w;
                saveOptions();
                apply(true);
            }
        });
        widthRow.appendChild(widthLabel);
        widthRow.appendChild(select);

        panel.appendChild(head);
        panel.appendChild(actions);
        panel.appendChild(body);
        panel.appendChild(widthRow);

        (document.body || document.documentElement).appendChild(toggle);
        (document.body || document.documentElement).appendChild(panel);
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

        if (OPTIONS.fixExcerptOverlap) {
            rules.push(`
                .Search-container .RichContent.is-collapsed .RichContent-inner,
                .SearchMain .RichContent.is-collapsed .RichContent-inner {
                    max-height: none !important;
                    margin-bottom: 4px !important;
                }
            `);
        }
        if (OPTIONS.hideLeftNav) {
            rules.push(`
                [data-za-detail-view-path-module="SideBar"],
                .GlobalSideBar,
                .GlobalSideBar-nav,
                .css-txb60n { display: none !important; }
            `);
        }
        if (OPTIONS.hideRightTrending) {
            rules.push(`
                .SearchSideBar,
                .TopstorySideBar,
                aside.SideBar,
                .AppHeader + div > aside,
                main > aside,
                .SearchMain > aside,
                .Topstory-container > .Topstory-sidebar,
                .css-t9zu9r > .css-14mwtba,
                .Topstory-container > .css-1o4togs,
                .Topstory-container > div:last-child:not(.Topstory-mainColumn):not(.css-1kj2mk):not(:has(.Topstory-feed)),
                .Topstory-sidebar,
                .TopstorySideBar,
                .HotSearchCard,
                .RecommendedAuthorsCard,
                .Topstory-container > .css-1o4togs > .css-18888ld { display: none !important; }
            `);
        }
        if (OPTIONS.hideQuestionSide) {
            rules.push(`
                .QuestionSideBar,
                .Question-mainColumn + .Question-sideColumn,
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
                nav a[href="https://www.zhihu.com/hot"],
                nav a[href^="https://www.zhihu.com/hot?"],
                nav a[href="/hot"] { display: none !important; }
            `);
        }
        if (OPTIONS.hideFollowTab) {
            rules.push(`
                nav a[href="https://www.zhihu.com/follow"],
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
                a[href*="zhida.zhihu.com"],
                a[href*="type=zhida"],
                li.Tabs-item:has(a[href*="type=zhida"]),
                [data-testid="Button:ignore_entrance_btn"],
                [data-testid*="zhida"],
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
                .SearchTabs-actions,
                .PageHeader:has(.SearchTabs-actions) { display: none !important; }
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
        if (OPTIONS.hideAd) {
            rules.push(`
                [data-za-detail-view-path-is_ad="true"],
                .SearchResult-Card:has([data-za-detail-view-path-is_ad="true"]),
                .TopstoryItem:has([data-za-detail-view-path-is_ad="true"]),
                [class*="Pc-word-ads"],
                [data-za-detail-view-path-module="Ad"] { display: none !important; }
            `);
        }
        if (OPTIONS.hideRelatedSearch) {
            rules.push(`
                .RelevantQuery,
                .SearchResult-Card:has(.RelevantQuery),
                .List-item:has(.RelevantQuery) { display: none !important; }
            `);
        }
        if (OPTIONS.hideSaltCard) {
            rules.push(`
                .KfeCollection-PcCollegeCard-wrapper,
                .SearchResult-Card:has(.KfeCollection-PcCollegeCard-wrapper),
                .TopstoryItem:has(.KfeCollection-PcCollegeCard-wrapper),
                .List-item:has(.KfeCollection-PcCollegeCard-wrapper) { display: none !important; }
            `);
        }
        if (OPTIONS.hideArticleCard) {
            rules.push(`
                .SearchResult-Card:has(.ArticleItem),
                .List-item:has(.ArticleItem),
                .TopstoryItem:has(.ArticleItem) { display: none !important; }
            `);
        }
        if (OPTIONS.hideVideoPinCard) {
            rules.push(`
                .SearchResult-Card:has(.ZvideoItem),
                .SearchResult-Card:has(a[href*="/zvideo/"]),
                .SearchResult-Card:has(a[href*="/pin/"]),
                .TopstoryItem:has(.ZvideoItem),
                .TopstoryItem:has(a[href*="/zvideo/"]),
                .TopstoryItem:has(a[href*="/pin/"]) { display: none !important; }
            `);
        }
        if (OPTIONS.hideQuestionCard) {
            rules.push(`
                .SearchResult-Card:has(.QuestionItem),
                .List-item:has(.QuestionItem) { display: none !important; }
            `);
        }
        if (OPTIONS.hideTopicCard) {
            rules.push(`
                .SearchResult-Card:has([class*="TopicItem"]),
                .SearchResult-Card:has(a[href*="/topic/"]) { display: none !important; }
            `);
        }
        if (OPTIONS.hideWriteArea) {
            rules.push(`
                .Topstory-mainColumn .WriteArea { display: none !important; }
            `);
        }
        rules.push(`:root { --zhihu-clean-width: ${width}px; }`);
        if (OPTIONS.centerContent) {
            rules.push(`
                .css-t9zu9r { justify-content: center !important; width: 100% !important; max-width: none !important; }
                .css-t9zu9r > .css-12c3wuv {
                    width: var(--zhihu-clean-width) !important;
                    min-width: 0 !important;
                    max-width: var(--zhihu-clean-width) !important;
                    flex: 0 1 var(--zhihu-clean-width) !important;
                    margin-left: auto !important;
                    margin-right: auto !important;
                }
                .Topstory-container { max-width: var(--zhihu-clean-width) !important; margin-left: auto !important; margin-right: auto !important; }
                .Topstory-container:has(.Topstory-feed) > .Topstory-mainColumn {
                    width: 100% !important;
                    max-width: none !important;
                    flex: 1 1 auto !important;
                    margin-left: auto !important;
                    margin-right: auto !important;
                }
                .Topstory-container:has(.Topstory-recommend) { width: var(--zhihu-clean-width) !important; max-width: var(--zhihu-clean-width) !important; }
                .Topstory-container:has(.Topstory-recommend) > .Topstory-mainColumn {
                    width: 100% !important;
                    max-width: none !important;
                    flex: 1 1 auto !important;
                }
                .Topstory-container:has(.Topstory-recommend) .WriteArea,
                .Topstory-container:has(.Topstory-recommend) .Topstory-mainColumnCard,
                .Topstory-container:has(.Topstory-recommend) .Topstory-content,
                .Topstory-container:has(.Topstory-recommend) .ListShortcut,
                .Topstory-container:has(.Topstory-recommend) .Topstory-recommend,
                .Topstory-container:has(.Topstory-recommend) .Card.TopstoryItem,
                .Topstory-container:has(.Topstory-recommend) .Feed,
                .Topstory-container:has(.Topstory-recommend) .ContentItem {
                    width: 100% !important;
                    max-width: none !important;
                }
                .Topstory-container > .Topstory-mainColumn {
                    flex: 1 1 auto !important;
                    margin-left: auto !important;
                    margin-right: auto !important;
                }
                .Topstory-container > .css-1o4togs:not(:has(.Topstory-feed)) {
                    flex: 0 0 320px !important;
                }
                .SearchMain, .TopstoryMain, .Topstory-container,
                .App-main, .App-main > div, .Search-container, .Question-main {
                    max-width: var(--zhihu-clean-width) !important;
                    margin-left: auto !important;
                    margin-right: auto !important;
                }
                .App-main.css-12c3wuv {
                    max-width: var(--zhihu-clean-width) !important;
                    margin-left: auto !important;
                    margin-right: auto !important;
                }
                .Search-container.css-1m0n09c {
                    display: flex !important;
                    justify-content: center !important;
                    align-items: flex-start !important;
                }
                .Search-container > .css-o5zz3x {
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                }
                .Search-container > .css-o5zz3x,
                .App-main > div > .css-o5zz3x {
                    width: 100% !important;
                    max-width: 100% !important;
                    flex: 1 1 100% !important;
                }
                .SearchMain,
                .css-o5zz3x .SearchMain,
                .css-o5zz3x .SearchSections,
                .css-o5zz3x .SearchCorrection {
                    --container-main-column-width: 100% !important;
                    width: 100% !important;
                    max-width: 100% !important;
                }
                .SearchTabs-inner,
                .PageHeader { width: var(--zhihu-clean-width) !important; max-width: var(--zhihu-clean-width) !important; margin-left: auto !important; margin-right: auto !important; left: 0 !important; right: 0 !important; }
            `);
        }

        const nextRules = rules.join('\n');
        if (force || nextRules !== lastRules) {
            style.textContent = nextRules;
            lastRules = nextRules;
        }

        const markedLoop = (selector, attr, shouldHide, predicate) => {
            for (const el of document.querySelectorAll(selector)) {
                if (el.hasAttribute(attr) && (!shouldHide || (predicate && !predicate(el)))) {
                    el.removeAttribute(attr);
                    el.style.removeProperty('display');
                }
            }
            if (!shouldHide) return;
            for (const el of document.querySelectorAll(selector)) {
                if (!el.hasAttribute(attr) && (!predicate || predicate(el))) {
                    el.setAttribute(attr, '1');
                    el.style.setProperty('display', 'none', 'important');
                }
            }
        };

        markedLoop('.css-9x92ah', 'data-zcv-zhida-card', OPTIONS.hideZhida, function (block) {
            return !!block.querySelector('[data-testid*="zhida"]');
        });
        markedLoop('.SearchMain div', 'data-zcv-ai-summary', OPTIONS.hideZhida, function (el) {
            if (el.children.length < 2 || el.closest('[data-zcv-ai-summary]')) return false;
            const text = el.textContent || '';
            if (text.length < 200 || !text.includes('以上内容由 AI 生成')) return false;
            const rect = el.getBoundingClientRect();
            return rect.height > 0 && rect.height < 60 && el.scrollHeight > 300;
        });

        markedLoop('.SearchResult-Card', 'data-zcv-user-card', OPTIONS.hideUserCard, function (card) {
            const inner = card.querySelector('.ContentItem');
            return !!inner && !inner.classList.contains('AnswerItem') && !inner.classList.contains('ArticleItem');
        });
        markedLoop('.SearchResult-Card', 'data-zcv-salt-card', OPTIONS.hideSaltCard, function (card) {
            return !card.querySelector('.KfeCollection-PcCollegeCard-wrapper') && /盐选专栏/.test(card.textContent || '');
        });
        markedLoop('div, section, footer', 'data-zcv-footer', OPTIONS.hideFooter, function (el) {
            const r = el.getBoundingClientRect();
            const text = el.textContent || '';
            return r.height > 0 && r.height < 220 && text.includes('京ICP') && text.length < 300 &&
                !el.querySelector('.Card, .SearchResult-Card, .TopstoryItem');
        });

        if (OPTIONS.hideLeftNav || OPTIONS.hideRightTrending) {
            for (const el of document.querySelectorAll('aside, [role="complementary"]')) {
                if (el.id === TOGGLE_ID || el.id === PANEL_ID || el.closest('#' + PANEL_ID)) continue;
                const text = (el.textContent || '').slice(0, 500);
                const leftHit = OPTIONS.hideLeftNav && /首页[\s\S]*专栏[\s\S]*圈子[\s\S]*直答/.test(text);
                const rightHit = OPTIONS.hideRightTrending && /大家都在搜/.test(text);
                if (leftHit || rightHit) {
                    if (!el.dataset.zcvAside) {
                        el.dataset.zcvAside = '1';
                        el.style.setProperty('display', 'none', 'important');
                    }
                } else if (el.dataset.zcvAside) {
                    delete el.dataset.zcvAside;
                    el.style.removeProperty('display');
                }
            }
        } else {
            for (const el of document.querySelectorAll('[data-zcv-aside]')) {
                delete el.dataset.zcvAside;
                el.style.removeProperty('display');
            }
        }

        if (OPTIONS.autoExpandExcerpt) {
            const buttons = document.querySelectorAll('.RichContent.is-collapsed button.ContentItem-more');
            let expanded = 0;
            for (const btn of buttons) {
                if (expanded >= 20) break;
                if (btn.dataset.zcvExpanded) continue;
                btn.dataset.zcvExpanded = '1';
                try { btn.click(); } catch (e) {}
                expanded++;
            }
        }
        lastAutoExpand = OPTIONS.autoExpandExcerpt;
    }

    function isBlankSide(event) {
        if (!OPTIONS.blankCollapse) return false;
        const width = window.innerWidth;
        if (width <= 900) return false;
        const margin = Math.max((width - (OPTIONS.contentWidth || 1000)) / 2, 50);
        return event.clientX < margin || event.clientX > (width - margin) ||
            event.target === document.body || event.target === document.documentElement;
    }

    function collapseVisibleAnswer(force) {
        let clicked = 0;
        for (const el of document.querySelectorAll('button, [role="button"], a, [data-zop-retract-question]')) {
            if (!(el instanceof HTMLElement)) continue;
            if (el.id === TOGGLE_ID || el.closest('#' + PANEL_ID)) continue;
            const text = (el.textContent || '').trim();
            const aria = (el.getAttribute('aria-label') || '') + ' ' + (el.getAttribute('title') || '');
            if (!force && (text.includes('展开') || aria.includes('展开'))) continue;
            const isCollapse = el.hasAttribute('data-zop-retract-question') ||
                text === '收起回答' || text === '收起' || text.includes('收起评论') ||
                aria.includes('收起') ||
                el.classList.contains('ContentItem-rightButton') ||
                el.classList.contains('css-mwt3lq');
            if (isCollapse) {
                const rect = el.getBoundingClientRect();
                if (rect.top >= -200 && rect.top <= window.innerHeight + 200) {
                    el.click();
                    clicked++;
                }
            }
        }
        return clicked;
    }

    document.addEventListener('click', function (event) {
        if (isBlankSide(event)) {
            collapseVisibleAnswer(true);
            setTimeout(() => collapseVisibleAnswer(true), 120);
            setTimeout(() => collapseVisibleAnswer(true), 400);
        }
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
})();
