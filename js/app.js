// ========== 主应用逻辑 ==========
console.log('[app.js] version: 2026-05-15-v3');

// 页面初始化
function initApp() {
    // 初始化抽奖管理器
    LotteryManager.init();
    
    // 渲染所有数据
    renderAll();
    
    // 更新统计信息和轮次信息
    updateStats();
    updateRoundInfo();
    
    // 更新奖品管理页面的轮次下拉框
    updatePrizeRoundOptions();
    
    // 渲染轮次管理页面
    RoundManager.renderManagement();
    
    // 恢复上次浏览的页面（优先 URL hash，其次 localStorage）
    const hashPage = window.location.hash.slice(1);
    const savedPage = hashPage || Storage.loadCurrentPage();
    const validPages = ['lottery', 'employees', 'rounds', 'prizes', 'winners', 'settings'];
    const targetPage = validPages.includes(savedPage) ? savedPage : 'lottery';
    showPage(targetPage, false);

    // 批量删除：全选框事件
    const selectAllCb = document.getElementById('select-all-employees');
    if (selectAllCb) {
        selectAllCb.addEventListener('change', function() {
            document.querySelectorAll('.emp-checkbox').forEach(cb => cb.checked = selectAllCb.checked);
            updateBatchDeleteButton();
        });
    }
    // 批量删除：单个复选框事件（委托到 tbody）
    const empTbody = document.getElementById('employees-tbody');
    if (empTbody) {
        empTbody.addEventListener('change', function(e) {
            if (e.target.classList.contains('emp-checkbox')) {
                updateBatchDeleteButton();
                // 同步全选框状态
                const allCbs = document.querySelectorAll('.emp-checkbox');
                if (selectAllCb) {
                    selectAllCb.checked = allCbs.length > 0 && Array.from(allCbs).every(cb => cb.checked);
                }
            }
        });
    }
}

// 渲染所有数据
function renderAll() {
    EmployeeManager.renderTable();
    PrizeManager.renderList();
    LotteryManager.renderWinners();
}

// 页面切换
function showPage(pageName, pushHash = true) {
    // 隐藏所有页面
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    
    // 移除所有导航项的活动状态
    document.querySelectorAll('.nav-item').forEach(nav => {
        nav.classList.remove('active');
    });

    // 显示目标页面
    const targetPage = document.getElementById(`page-${pageName}`);
    if (targetPage) {
        targetPage.classList.add('active');
    }

    // 激活对应的导航项
    const targetNav = document.querySelector(`.nav-item[data-page="${pageName}"]`);
    if (targetNav) {
        targetNav.classList.add('active');
    }

    // 保存当前页面状态到 hash 和 localStorage
    if (pushHash) {
        window.location.hash = pageName;
    }
    Storage.saveCurrentPage(pageName);

    // 移动端自动关闭侧边栏
    if (window.innerWidth <= 768) {
        const sidebar = document.getElementById('sidebar');
        sidebar.classList.remove('active');
    }
}

// 更新统计信息和轮次信息
function updateStats() {
    // 计算参与人数（状态为"参与"且未中奖）
    const availableEmployees = LotteryManager.getAvailableEmployees();
    const total = availableEmployees.length;
    
    // 计算已中奖人数
    const drawn = LotteryManager.winners.length;
    
    // 计算剩余人数
    const remaining = Math.max(0, total - drawn);

    const statTotal = document.getElementById('stat-total');
    const statDrawn = document.getElementById('stat-drawn');
    const statRemaining = document.getElementById('stat-remaining');
    
    if (statTotal) statTotal.textContent = total;
    if (statDrawn) statDrawn.textContent = drawn;
    if (statRemaining) statRemaining.textContent = remaining;

    // 更新轮次信息
    updateRoundInfo();
}

// 更新轮次信息显示
function updateRoundInfo() {
    const currentRound = RoundManager.getCurrent();
    const roundNameElement = document.getElementById('current-round-name');
    const prizeShowcaseImage = document.getElementById('prize-showcase-image');
    const prizeShowcaseName = document.getElementById('prize-showcase-name');
    const prizeShowcaseValue = document.getElementById('prize-showcase-value');
    
    if (!roundNameElement) return;
    
    if (!currentRound) {
        roundNameElement.textContent = '请先在抽奖管理中设置轮次';
        const drawCountHint = document.getElementById('round-draw-count-hint');
        if (drawCountHint) drawCountHint.textContent = '';
        if (prizeShowcaseImage) prizeShowcaseImage.innerHTML = '<i class="fa-solid fa-gift"></i>';
        if (prizeShowcaseName) prizeShowcaseName.textContent = '等待抽奖...';
        if (prizeShowcaseValue) prizeShowcaseValue.textContent = '';
        return;
    }
    
    // 显示轮次名称
    roundNameElement.textContent = currentRound.name;

    // 显示抽取人数提示（= 轮次独立设置的 drawCount）
    const drawCountHint = document.getElementById('round-draw-count-hint');
    if (drawCountHint) {
        const drawCount = parseInt(currentRound.drawCount) || 1;
        drawCountHint.textContent = drawCount > 0 ? `抽取 ${drawCount} 人` : '';
    }
    
    // 获取该轮次的奖品
    const prizeIds = currentRound.prizeIds || [];
    const allPrizes = PrizeManager.getAll();
    const prizes = allPrizes.filter(p => prizeIds.includes(p.id) || p.roundId === currentRound.id);
    
    // 显示第一个奖品的信息（作为主展示奖品）
    if (prizes.length > 0 && prizeShowcaseImage && prizeShowcaseName) {
        const mainPrize = prizes[0];
        
        if (mainPrize.imageData) {
            prizeShowcaseImage.innerHTML = `<img src="${mainPrize.imageData}" alt="${mainPrize.name}">`;
        } else {
            prizeShowcaseImage.innerHTML = '<i class="fa-solid fa-gift"></i>';
        }
        
        prizeShowcaseName.textContent = mainPrize.name;
        prizeShowcaseValue.textContent = mainPrize.value ? `价值：${mainPrize.value}` : '';
    } else {
        if (prizeShowcaseImage) prizeShowcaseImage.innerHTML = '<i class="fa-solid fa-gift"></i>';
        if (prizeShowcaseName) prizeShowcaseName.textContent = '该轮次未关联奖品';
        if (prizeShowcaseValue) prizeShowcaseValue.textContent = '';
    }
}

// 弹窗控制
function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
    }
}

// 顶部通知（类似 Element UI Message）
function showNotify(message, type, duration) {
    type = type || 'success';
    duration = duration || 1000;
    var container = document.querySelector('.notify-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'notify-container';
        document.body.appendChild(container);
    }
    var iconMap = {
        success: 'fa-circle-check',
        warning: 'fa-triangle-exclamation',
        error: 'fa-circle-xmark',
        info: 'fa-circle-info'
    };
    var item = document.createElement('div');
    item.className = 'notify-item notify-' + type;
    item.innerHTML = '<i class="fa-solid ' + (iconMap[type] || iconMap.info) + '"></i> ' + message;
    container.appendChild(item);
    requestAnimationFrame(function() {
        requestAnimationFrame(function() {
            item.classList.add('notify-show');
        });
    });
    setTimeout(function() {
        item.classList.remove('notify-show');
        setTimeout(function() {
            if (item.parentNode) item.remove();
            if (container.children.length === 0 && container.parentNode) {
                container.remove();
            }
        }, 300);
    }, duration);
}

// 点击弹窗外部关闭
window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.classList.remove('active');
    }
};

// 切换侧边栏（移动端）
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('active');
}

// 全屏切换
function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
    } else {
        document.exitFullscreen().catch(() => {});
    }
}
// 同步全屏状态：隐藏/显示侧边栏 + 更新按钮文字
document.addEventListener('fullscreenchange', () => {
    const btn = document.querySelector('.btn-fullscreen');
    if (!btn) return;
    const icon = btn.querySelector('i');
    const span = btn.querySelector('span');
    const isFs = !!document.fullscreenElement;
    if (icon) icon.className = isFs ? 'fa-solid fa-compress' : 'fa-solid fa-expand';
    if (span) span.textContent = isFs ? '退出全屏' : '全屏';
    document.body.classList.toggle('lottery-fullscreen', isFs);
});

// 键盘快捷键
document.addEventListener('keydown', function(event) {
    // 空格键控制抽奖开始/停止
    if (event.code === 'Space' && !event.target.matches('input, textarea, select')) {
        event.preventDefault();
        const activePage = document.querySelector('.page.active');
        if (activePage && activePage.id === 'page-lottery') {
            toggleLottery();
        }
    }
});

// 窗口大小变化时处理侧边栏
window.addEventListener('resize', function() {
    if (window.innerWidth > 768) {
        const sidebar = document.getElementById('sidebar');
        sidebar.classList.remove('active');
    }
});

// 监听浏览器前进/后退，同步页面切换
window.addEventListener('hashchange', function() {
    const hashPage = window.location.hash.slice(1);
    const validPages = ['lottery', 'employees', 'rounds', 'prizes', 'winners', 'settings'];
    if (validPages.includes(hashPage)) {
        showPage(hashPage, false);
    }
});

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    initApp();
});

// 防止表单提交刷新页面
document.addEventListener('submit', function(event) {
    event.preventDefault();
});

function exportAllData() {
    const data = Storage.exportAll();
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `抽奖系统数据_${new Date().getTime()}.json`;
    link.click();
    showNotify('数据导出成功！');
}

function importAllData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            Storage.importAll(data);
            renderAll();
            updateStats();
            showNotify('数据导入成功！');
        } catch (error) {
            showToast('数据格式错误，请选择正确的JSON文件！', '错误');
        }
    };
    reader.readAsText(file);
}

// 清空所有数据
function clearAllData() {
    showConfirm('确定要清空所有数据吗？\n此操作不可恢复！', () => {
        showConfirm('再次确认：清空所有数据？', () => {
            Storage.clearAll();
            location.reload();
        }, '再次确认');
    }, '清空数据');
}

// 添加数据管理按钮（可选）
function addDataManagementButtons() {
    const header = document.querySelector('.sidebar-footer');
    if (!header) return;
    
    header.innerHTML = `
        <button class="btn-mobile-toggle" onclick="toggleSidebar()"><i class="fa-solid fa-bars"></i></button>
        <div style="margin-top: 10px;">
            <button class="btn btn-small" onclick="exportAllData()" style="width: 100%; margin-bottom: 5px;"><i class="fa-solid fa-file-export"></i> 导出数据</button>
            <button class="btn btn-small" onclick="document.getElementById('import-file').click()" style="width: 100%; margin-bottom: 5px;"><i class="fa-solid fa-file-import"></i> 导入数据</button>
            <button class="btn btn-small btn-danger" onclick="clearAllData()" style="width: 100%;"><i class="fa-solid fa-trash-can"></i> 清空数据</button>
        </div>
        <input type="file" id="import-file" accept=".json" onchange="importAllData(event)" style="display: none;">
    `;
}

// 在页面加载时添加数据管理按钮
window.addEventListener('DOMContentLoaded', function() {
    setTimeout(addDataManagementButtons, 100);
});

// 清除所有中奖记录
function clearAllWinners() {
    showConfirm('确定要清除所有中奖记录吗？\n清除后抽奖大厅可以重新开始抽奖。', () => {
        // 清除 LotteryManager 中的中奖记录
        LotteryManager.winners = [];
        Storage.saveWinners([]);

        // 重置所有员工的中奖状态
        const employees = EmployeeManager.getAll();
        employees.forEach(emp => {
            emp.won = false;
        });
        EmployeeManager.saveAll(employees);

        // 重置所有轮次的完成状态
        const rounds = RoundManager.getAll();
        rounds.forEach(round => {
            round.completed = false;
        });
        RoundManager.saveAll(rounds);

        // 重置当前轮次为第一个（order=1）
        RoundManager.setCurrent(0);
        RoundManager.renderTabs();

        // 重新渲染所有数据
        LotteryManager.renderWinners();
        EmployeeManager.renderTable();
        PrizeManager.renderList();
        RoundManager.renderManagement();

        // 更新统计信息和轮次信息
        updateStats();
        updateRoundInfo();

        // 重置 LotteryManager 状态
        LotteryManager.isRolling = false;
        LotteryManager.roundCompleted = false;
        LotteryManager.updateButton();

        // 重置抽奖大厅显示区域为初始状态
        const display = document.getElementById('lottery-display');
        if (display) {
            display.classList.remove('rolling');
            display.classList.remove('condensed');
            display.classList.add('waiting');
            display.innerHTML = `
                <div class="employee-display">
                    <div class="employee-avatar"><i class="fa-solid fa-user"></i></div>
                    <div class="employee-name">等待抽奖...</div>
                </div>
            `;
        }

        showNotify('中奖记录已清除！抽奖大厅可以重新开始抽奖。');
    });
}

// 添加示例员工数据
function addSampleEmployees() {
    const sampleEmployees = [
        { name: '张伟', phone: '13800010001', department: '技术部', position: '前端工程师', status: '参与' },
        { name: '李娜', phone: '13800010002', department: '设计部', position: 'UI设计师', status: '参与' },
        { name: '王强', phone: '13800010003', department: '技术部', position: '后端工程师', status: '参与' },
        { name: '刘芳', phone: '13800010004', department: '市场部', position: '市场专员', status: '参与' },
        { name: '陈明', phone: '13800010005', department: '技术部', position: '测试工程师', status: '参与' },
        { name: '杨丽', phone: '13800010006', department: '人事部', position: 'HR专员', status: '参与' },
        { name: '赵勇', phone: '13800010007', department: '销售部', position: '销售经理', status: '参与' },
        { name: '黄敏', phone: '13800010008', department: '财务部', position: '会计', status: '参与' },
        { name: '周杰', phone: '13800010009', department: '技术部', position: '技术总监', status: '参与' },
        { name: '吴霞', phone: '13800010010', department: '产品部', position: '产品经理', status: '参与' }
    ];

    const employees = EmployeeManager.getAll();
    const startId = employees.length > 0 ? Math.max(...employees.map(e => e.id)) + 1 : 1;
    
    sampleEmployees.forEach((empData, index) => {
        empData.id = startId + index;
        empData.won = false;
        employees.push(empData);
    });
    
    EmployeeManager.saveAll(employees);
    EmployeeManager.renderTable();
    updateStats();
}

// ========== 签到功能 ==========
let signinPollingTimer = null;
let signinServerUrl = 'http://localhost:8080';

// 打开签到弹窗
function openSigninModal() {
    const modal = document.getElementById('signin-modal');
    if (modal) modal.classList.add('active');
    detectSigninServer();
    startSigninPolling();
}

// 关闭签到弹窗
function closeSigninModal() {
    const modal = document.getElementById('signin-modal');
    if (modal) modal.classList.remove('active');
    stopSigninPolling();
}

// 检测签到服务状态并生成二维码
async function detectSigninServer() {
    const container = document.getElementById('qrcode');
    const urlDisplay = document.getElementById('signin-url-display');

    try {
        const resp = await fetch('http://localhost:8080/api/health');
        if (resp.ok) {
            const data = await resp.json();
            signinServerUrl = 'http://' + (await getLocalIp()) + ':8080/signin';
            renderQrCode(signinServerUrl);
            if (urlDisplay) {
                urlDisplay.textContent = '签到地址：' + signinServerUrl;
                urlDisplay.style.color = '#67c23a';
            }
            return;
        }
    } catch (e) { /* 服务未启动 */ }

    if (container) {
        container.innerHTML = '<div style="width:200px;height:200px;display:flex;align-items:center;justify-content:center;color:#909399;font-size:13px;border:1px dashed #dcdfe6;border-radius:8px;padding:16px;text-align:center;">请先启动签到服务</div>';
    }
    if (urlDisplay) {
        urlDisplay.innerHTML = '请在终端运行：<code style="background:#f5f7fa;padding:2px 6px;border-radius:3px;font-size:12px;">cd server && node server.js</code>';
        urlDisplay.style.color = '#e6a23c';
    }
}

// 获取本机局域网 IP（WebRTC 方式）
async function getLocalIp() {
    try {
        const pc = new RTCPeerConnection({ iceServers: [] });
        pc.createDataChannel('');
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const offerStr = JSON.stringify(pc.localDescription);
        const match = offerStr.match(/192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+/);
        pc.close();
        if (match) return match[0];
    } catch (e) {}
    return 'localhost';
}

// 渲染二维码（使用免费 API，国内可用）
function renderQrCode(url) {
    const container = document.getElementById('qrcode');
    if (!container) return;
    // 使用 qrserver.com 免费 API（国内可访问）
    container.innerHTML = '<img src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent(url) + '" alt="签到二维码" style="border-radius:8px;">';
}

// 刷新二维码
function refreshQrCode() {
    detectSigninServer();
}

// 复制签到链接
function copySigninUrl() {
    if (!signinServerUrl) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(signinServerUrl).then(() => {
            showNotify('链接已复制！');
        }).catch(() => fallbackCopy(signinServerUrl));
    } else {
        fallbackCopy(signinServerUrl);
    }
}

function fallbackCopy(text) {
    const input = document.createElement('input');
    input.value = text;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    input.remove();
    showNotify('链接已复制！');
}

// 启动轮询：检测待导入人员
function startSigninPolling() {
    stopSigninPolling();
    signinPollingTimer = setInterval(async () => {
        try {
            const resp = await fetch('http://localhost:8080/api/pending');
            if (!resp.ok) return;
            const result = await resp.json();
            if (result.success && result.data && result.data.length > 0) {
                await importPendingEmployees(result.data);
            }
        } catch (e) { /* 服务未启动，忽略 */ }
    }, 3000);
}

// 停止轮询
function stopSigninPolling() {
    if (signinPollingTimer) {
        clearInterval(signinPollingTimer);
        signinPollingTimer = null;
    }
}