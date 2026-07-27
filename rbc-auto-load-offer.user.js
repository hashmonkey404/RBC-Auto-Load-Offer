// ==UserScript==
// @name         RBC Auto Load Offer 20260707
// @namespace    http://tampermonkey.net/
// @version      1.0.3
// @description  自动展开所有页面、提取 Offer ID、静默激活并显示进度条
// @match        https://www1.royalbank.com/sgw1/secureapp/uy20/myoffers/*
// @match        https://*.royalbank.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=royalbank.com
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    let statusText, progressFill, actionBtn;

    // 获取 XSRF Token
    function getXsrfToken() {
        const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
        return match ? decodeURIComponent(match[1]) : '';
    }

    // 延时函数
    const sleep = ms => new Promise(r => setTimeout(r, ms));

    // 自动点击 "Show more" 直到全部展开
    async function expandAllOffers() {
        while (true) {
            // 查找 load-more 按钮
            const loadMoreBtn = document.querySelector('.load-more-btn, input[value="Show more"]');
            if (!loadMoreBtn || loadMoreBtn.style.display === 'none' || loadMoreBtn.disabled) {
                break; // 找不到按钮或按钮被隐藏，说明展开完毕
            }
            statusText.innerText = '正在加载更多页面...';
            loadMoreBtn.click();
            await sleep(1500); // 等待 1.5 秒让新数据渲染
        }
    }

    // 发送激活请求 (返回 true/false 表示是否成功)
    async function loadRbcOffer(offerId, cardElement) {
        const token = getXsrfToken();
        const timestamp = Date.now();
        const payload = JSON.stringify({ id: parseInt(offerId) });

        try {
            const response = await fetch(`/sgw1/UY20/Offers-Interactions/v1/client/offers/${offerId}?func=loadOffer`, {
                method: 'POST',
                headers: {
                    'accept': 'application/json, text/plain, */*',
                    'content-type': 'application/json',
                    'presentmenttype': 'OffersModal',
                    'requestid': `REQUEST-${timestamp}`,
                    'sessionid': `SESSION-${timestamp - 1000}`,
                    'x-xsrf-token': token
                },
                body: payload
            });

            if (response.ok) {
                if (cardElement) {
                    cardElement.style.opacity = '0.3';
                    cardElement.style.pointerEvents = 'none';
                }
                return true;
            }
        } catch (error) {
            console.error(`[-] Offer ${offerId} 请求出错:`, error);
        }
        return false;
    }

    // 主执行流程
    async function startProcess() {
        actionBtn.disabled = true;
        actionBtn.style.background = '#666';

        // 1. 先展开所有页面
        await expandAllOffers();

        // 2. 获取页面上所有的 Offer 卡片
        const offerCards = document.querySelectorAll('offers-card[id^="availableOffers-"]');
        const total = offerCards.length;

        if (total === 0) {
            statusText.innerText = '没有找到待激活的 Offer';
            actionBtn.innerText = '完成';
            return;
        }

        // 3. 开始执行并更新进度条
        let successCount = 0;
        document.getElementById('rbc-progress-bar').style.display = 'block'; // 显示进度条

        for (let i = 0; i < total; i++) {
            const card = offerCards[i];
            const offerId = card.id.replace('availableOffers-', '');

            statusText.innerText = `正在激活: ${i + 1} / ${total}`;

            // 发送请求
            const isSuccess = await loadRbcOffer(offerId, card);
            if (isSuccess) successCount++;

            // 更新进度条 UI
            const percent = ((i + 1) / total) * 100;
            progressFill.style.width = `${percent}%`;

            // 间隔 1 秒发送下一个，防止触发风控
            if (i < total - 1) {
                await sleep(1000);
            }
        }

        // 4. 结束处理
        statusText.innerText = `执行完毕！成功激活 ${successCount} 个`;
        actionBtn.innerText = '请刷新页面';
        progressFill.style.background = '#28a745'; // 进度条变绿
    }

    // 创建现代化 UI 面板
    function createUI() {
        if (document.getElementById('rbc-auto-panel')) return;

        // 主容器
        const panel = document.createElement('div');
        panel.id = 'rbc-auto-panel';
        panel.style.cssText = `
            position: fixed; bottom: 20px; right: 20px; z-index: 999999;
            width: 250px; background: white; border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15); padding: 15px;
            font-family: Arial, sans-serif; border: 1px solid #ddd;
        `;

        // 状态文字
        statusText = document.createElement('div');
        statusText.innerText = '准备就绪';
        statusText.style.cssText = 'font-size: 14px; margin-bottom: 10px; color: #333; text-align: center; font-weight: bold;';

        // 进度条背景
        const progressBar = document.createElement('div');
        progressBar.id = 'rbc-progress-bar';
        progressBar.style.cssText = 'width: 100%; height: 8px; background: #eee; border-radius: 4px; margin-bottom: 15px; display: none; overflow: hidden;';

        // 进度条填充
        progressFill = document.createElement('div');
        progressFill.style.cssText = 'width: 0%; height: 100%; background: #0054A4; transition: width 0.3s ease;';
        progressBar.appendChild(progressFill);

        // 按钮
        actionBtn = document.createElement('button');
        actionBtn.innerText = '一键展开并激活所有 Offer';
        actionBtn.style.cssText = `
            width: 100%; padding: 10px; background: #0054A4; color: white;
            border: none; border-radius: 5px; cursor: pointer; font-weight: bold;
        `;

        actionBtn.addEventListener('click', startProcess);

        panel.appendChild(statusText);
        panel.appendChild(progressBar);
        panel.appendChild(actionBtn);
        document.body.appendChild(panel);
    }

    // 替换为动态路由检测代码
    setInterval(() => {
        // 检查当前网址的 hash 部分是否包含目标路径
        const isTargetPage = window.location.hash.includes('#/offers/summary');
        const panel = document.getElementById('rbc-auto-panel');

        if (isTargetPage && !panel) {
            // 如果在目标页面，且面板不存在，则创建显示
            createUI();
        } else if (!isTargetPage && panel) {
            // 如果离开了目标页面，且面板还存在，则自动移除
            panel.remove();
        }
    }, 1000); // 每秒检测一次网址变化

})();
