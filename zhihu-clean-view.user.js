// ==UserScript==
// @name         知乎净界 / Zhihu Clean View
// @name:zh-CN   知乎净界
// @version      2.6.1
// @description  隐藏知乎两侧栏/热榜/看山/知乎直答，拓宽主内容并支持点击空白收起回答
// @match        *://www.zhihu.com/*
// @run-at       document-end
// ==/UserScript==

(function () {
    'use strict';

    const STYLE_ID = 'zhihu-hide-sides-style';
    const STORAGE_KEY = 'zhihu-hide-sides-options-v1';

    const DEFAULTS = {
        hideLeftNav: true,
        hideRightTrending: true,
        hideKanshan: true,
        hideZhida: true,
        hideCreator: true,
        hideHotTab: true,
        centerContent: true,
        blankCollapse: true,
        panelOpen: false
    };

    const OPTIONS = Object.assign({}, DEFAULTS, (() => {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
        } catch (error) {
            return {};
        }
    })());

    function saveOptions() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(OPTIONS));
        } catch (error) {}
    }

    const FEATURES = [
        ['hideLeftNav', '隐藏左侧导航'],
        ['hideRightTrending', '隐藏右侧热搜'],
        ['hideKanshan', '隐藏看山/悬浮按钮'],
        ['hideZhida', '去除知乎直答'],
        ['hideCreator', '隐藏创作中心入口'],
        ['hideHotTab', '去除热榜'],
        ['centerContent', '主内容居中'],
        ['blankCollapse', '点击空白收起回答']
    ];

    const PANEL_STYLE_ID = 'zhihu-hide-sides-panel-style';
    const TOGGLE_ID = 'zhihu-hide-sides-toggle';
    const PANEL_ID = 'zhihu-hide-sides-panel';

    let lastRules = '';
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
                min-width: 190px !important;
                padding: 10px 12px !important;
                border-radius: 8px !important;
                border: 1px solid rgba(255,255,255,0.2) !important;
                background: rgba(30,30,30,0.94) !important;
                color: #eee !important;
                font-size: 13px !important;
                box-shadow: 0 4px 16px rgba(0,0,0,0.4) !important;
            }
            #${PANEL_ID} label {
                display: flex !important;
                align-items: center !important;
                gap: 8px !important;
                padding: 4px 0 !important;
                cursor: pointer !important;
            }
            #${PANEL_ID} input { margin: 0 !important; cursor: pointer !important; }
        `;
        (document.head || document.documentElement).appendChild(style);
    }

    function syncPanel() {
        for (const [key] of FEATURES) {
            const input = document.getElementById(`${PANEL_ID}-${key}`);
            if (input) input.checked = !!OPTIONS[key];
        }
        const panel = document.getElementById(PANEL_ID);
        if (panel) panel.style.display = OPTIONS.panelOpen ? 'block' : 'none';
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
        for (const [key, label] of FEATURES) {
            const row = document.createElement('label');
            const input = document.createElement('input');
            input.id = `${PANEL_ID}-${key}`;
            input.type = 'checkbox';
            input.checked = !!OPTIONS[key];
            input.addEventListener('change', function () {
                OPTIONS[key] = input.checked;
                saveOptions();
                apply();
            });
            row.appendChild(input);
            row.appendChild(document.createTextNode(label));
            panel.appendChild(row);
        }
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
        const rules = [
            `
                .Search-container .RichContent.is-collapsed .RichContent-inner,
                .SearchMain .RichContent.is-collapsed .RichContent-inner {
                    max-height: none !important;
                    margin-bottom: 4px !important;
                }
            `
        ];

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
                .QuestionSideBar,
                aside.SideBar,
                .AppHeader + div > aside,
                main > aside,
                .SearchMain > aside,
                .Topstory-container > .Topstory-sidebar,
                .Question-mainColumn + .Question-sideColumn,
                .css-t9zu9r > .css-14mwtba,
                .Topstory-container > div:last-child:not(.Topstory-mainColumn):not(.css-1kj2mk):not(.css-1o4togs):not(:has(.HotSearchCard)),
                .Topstory-sidebar,
                .TopstorySideBar,
                .HotSearchCard,
                .RecommendedAuthorsCard,
                .Topstory-container > .css-1o4togs > .css-18888ld { display: none !important; }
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
        if (OPTIONS.hideCreator) {
            rules.push(`
                .GlobalSideBar-creator,
                a[href="https://www.zhihu.com/creator"],
                .LeanAppHeaderBar a[href*="/creator"] { display: none !important; }
            `);
        }
        if (OPTIONS.hideHotTab) {
            rules.push(`
                a[href="https://www.zhihu.com/hot"],
                a[href^="https://www.zhihu.com/hot?"],
                a[href="/hot"] { display: none !important; }
            `);
        }
        if (OPTIONS.centerContent) {
            rules.push(`
                :root { --zhihu-clean-width: 1000px; }
                .css-t9zu9r { justify-content: center !important; width: 100% !important; max-width: none !important; }
                .css-t9zu9r > .css-12c3wuv {
                    width: var(--zhihu-clean-width) !important;
                    min-width: 0 !important;
                    max-width: var(--zhihu-clean-width) !important;
                    flex: 0 1 var(--zhihu-clean-width) !important;
                    margin-left: auto !important;
                    margin-right: auto !important;
                }
                .Topstory-container { max-width: var(--zhihu-clean-width) !important; }
                .Topstory-container:has(.Topstory-feed) > .Topstory-mainColumn,
                .Topstory-container:has(.Topstory-feed) > .css-1o4togs {
                    width: 100% !important;
                    max-width: none !important;
                    flex: 1 1 auto !important;
                    margin-left: auto !important;
                    margin-right: auto !important;
                }
                .Topstory-container:has(.Topstory-recommend) { width: var(--zhihu-clean-width) !important; max-width: var(--zhihu-clean-width) !important; }
                .Topstory-container:has(.Topstory-recommend) > .Topstory-mainColumn,
                .Topstory-container:has(.Topstory-recommend) > .css-1o4togs {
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
                .Topstory-container:has(.Topstory-recommend) > .css-1o4togs { display: none !important; }
                .Topstory-container > .Topstory-mainColumn {
                    flex: 1 1 auto !important;
                    margin-left: auto !important;
                    margin-right: auto !important;
                }
                .Topstory-container > .css-1o4togs:not(:has(.Topstory-feed)) {
                    width: 320px !important;
                    flex: 0 0 320px !important;
                    margin-left: 0 !important;
                    margin-right: 0 !important;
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
                .App-main > div > .css-o5zz3x {
                    width: 100% !important;
                    flex: 1 1 auto !important;
                }
                .SearchMain { width: 100% !important; }
            `);
        }

        const nextRules = rules.join('\n');
        if (force || nextRules !== lastRules) {
            style.textContent = nextRules;
            lastRules = nextRules;
        }

        for (const el of document.querySelectorAll('[data-zhihu-hide-zhida]')) {
            if (!OPTIONS.hideZhida) {
                delete el.dataset.zhihuHideZhida;
                el.style.removeProperty('display');
            }
        }
        for (const block of document.querySelectorAll('[data-zhihu-hide-zhida-card]')) {
            if (!OPTIONS.hideZhida) {
                delete block.dataset.zhihuHideZhidaCard;
                block.style.removeProperty('display');
            }
        }
        if (OPTIONS.hideZhida) {
            for (const block of document.querySelectorAll('.css-9x92ah')) {
                if (block.querySelector('[data-testid*="zhida"]')) {
                    block.dataset.zhihuHideZhidaCard = '1';
                    block.style.setProperty('display', 'none', 'important');
                }
            }
        for (const el of document.querySelectorAll('#SearchMain div')) {
                if (el.dataset.zhihuHideZhida || el.children.length < 2) continue;
                const text = el.textContent || '';
                if (text.length < 200 || !text.includes('以上内容由 AI 生成')) continue;
                const rect = el.getBoundingClientRect();
                if (rect.height > 0 && rect.height < 60 && el.scrollHeight > 300) {
                    el.dataset.zhihuHideZhida = '1';
                    el.style.setProperty('display', 'none', 'important');
                }
            }
        }

        if (OPTIONS.hideLeftNav || OPTIONS.hideRightTrending) {
            for (const el of document.querySelectorAll('aside, [role="complementary"]')) {
                if (el.id === TOGGLE_ID || el.id === PANEL_ID || el.closest('#' + PANEL_ID)) continue;
                if (el.dataset.zhihuHideSides) continue;
                const text = (el.textContent || '').slice(0, 500);
                const leftHit = OPTIONS.hideLeftNav && /首页[\s\S]*专栏[\s\S]*圈子[\s\S]*直答/.test(text);
                const rightHit = OPTIONS.hideRightTrending && /大家都在搜/.test(text);
                if (leftHit || rightHit) {
                    el.dataset.zhihuHideSides = '1';
                    el.style.setProperty('display', 'none', 'important');
                } else if (el.dataset.zhihuHideSides) {
                    delete el.dataset.zhihuHideSides;
                    el.style.removeProperty('display');
                }
            }
        }
    }

    function isBlankSide(event) {
        if (!OPTIONS.blankCollapse) return false;
        const width = window.innerWidth;
        if (width <= 1100) return false;
        const margin = Math.max((width - 1000) / 2, 50);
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
