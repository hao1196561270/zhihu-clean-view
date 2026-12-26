// ==UserScript==
// @name         知乎净界 / Zhihu Clean View
// @name:zh-CN   知乎净界
// @version      1.0
// @namespace    https://github.com/hao1196561270/zhihu-clean-view
// @license      MITNC-1.0
// @homepageURL  https://github.com/hao1196561270/zhihu-clean-view
// @description  知乎界面净化：26个独立开关隐藏侧栏/直答/广告/卡片/看山/热榜，可调主内容宽度并支持点击空白收起回答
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

    function syncPageHeader(width) {
        for (const ph of document.querySelectorAll('.PageHeader')) {
            if (!ph.querySelector('.SearchTabs')) continue;
            if (!OPTIONS.centerContent || OPTIONS.hideSearchTopTabs) {
                if (ph.dataset.zcvHeaderFixed === '1') {
                    ph.style.removeProperty('left');
                    ph.style.removeProperty('right');
                    ph.style.removeProperty('margin-left');
                    ph.style.removeProperty('margin-right');
                    ph.style.removeProperty('width');
                    ph.style.removeProperty('max-width');
                    delete ph.dataset.zcvHeaderFixed;
                }
                continue;
            }
            let targetX = Math.max(0, (window.innerWidth - width) / 2);
            let targetW = width;
            const sm = document.querySelector('.SearchMain');
            if (sm && sm.getClientRects().length && sm.getBoundingClientRect().width > 100) {
                const r = sm.getBoundingClientRect();
                targetX = r.left;
                targetW = r.width;
            }
            const cs = window.getComputedStyle(ph);
            const curLeft = parseFloat(cs.left) || 0;
            const rect = ph.getBoundingClientRect();
            const newLeft = Math.round((curLeft + (targetX - rect.left)) * 100) / 100;
            if (ph.dataset.zcvHeaderFixed !== '1' || Math.abs(rect.left - targetX) > 1 || Math.abs(rect.width - targetW) > 1) {
                ph.style.setProperty('margin-left', '0px', 'important');
                ph.style.setProperty('margin-right', '0px', 'important');
                ph.style.setProperty('right', 'auto', 'important');
                ph.style.setProperty('left', newLeft + 'px', 'important');
                ph.style.setProperty('width', Math.round(targetW) + 'px', 'important');
                ph.style.setProperty('max-width', Math.round(targetW) + 'px', 'important');
                ph.dataset.zcvHeaderFixed = '1';
            }
        }
        for (const tabs of document.querySelectorAll('.SearchTabs')) {
            const p = tabs.parentElement;
            if (!p || p === document.body || p.id === 'root') continue;
            if (p.children.length !== 1) continue;
            const shouldHide = OPTIONS.hideSearchTopTabs;
            if (shouldHide) {
                if (!p.hasAttribute('data-zcv-tabs-wrap')) p.setAttribute('data-zcv-tabs-wrap', '1');
            } else if (p.hasAttribute('data-zcv-tabs-wrap')) {
                p.removeAttribute('data-zcv-tabs-wrap');
            }
        }
        if (!OPTIONS.hideSearchTopTabs) {
            for (const p of document.querySelectorAll('[data-zcv-tabs-wrap]')) p.removeAttribute('data-zcv-tabs-wrap');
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
        rules.push(`:root { --zhihu-clean-width: ${width}px; }`);
        rules.push('[data-zcv-tabs-wrap] { display: none !important; }');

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

        rules.push(`:root { --zhihu-clean-width: ${width}px; }`);
        if (OPTIONS.centerContent) {
            rules.push(`
                .css-t9zu9r {
                    display: flex !important;
                    justify-content: center !important;
                    align-items: flex-start !important;
                    width: 100% !important;
                    max-width: none !important;
                    flex: 1 1 auto !important;
                    margin-left: 0 !important;
                    margin-right: 0 !important;
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                }
                .css-t9zu9r > .css-12c3wuv,
                .App-main.css-12c3wuv {
                    width: var(--zhihu-clean-width) !important;
                    min-width: 0 !important;
                    max-width: var(--zhihu-clean-width) !important;
                    flex: 0 1 var(--zhihu-clean-width) !important;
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
        if (isBlankSide(event)) collapseVisibleAnswer();
    }, false);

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
