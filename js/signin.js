// ========= 签到功能（独立文件，避免与 app.js 冲突） =========

let __signinTimer = null;
let __signinUrl = 'http://localhost:8080';

// 打开签到弹窗
function openSigninModal() {
    const modal = document.getElementById('signin-modal');
    if (modal) modal.classList.add('active');
    __detectSigninServer();
    __startPolling();
}

// 关闭签到弹窗
function closeSigninModal() {
    const modal = document.getElementById('signin-modal');
    if (modal) modal.classList.remove('active');
    __stopPolling();
}

// 检测签到服务状态
async function __detectSigninServer() {
    const container = document.getElementById('qrcode');
    const urlText = document.getElementById('signin-url-text');
    const statusText = document.getElementById('signin-status-text');

    try {
        const resp = await fetch('http://localhost:8080/api/health');
        if (resp.ok) {
            const data = await resp.json();
            const ip = (data.ips && data.ips.length > 0) ? data.ips[0] : 'localhost';
            __signinUrl = 'http://' + ip + ':8080';
            __renderQrCode(__signinUrl + '/signin');
            if (urlText) {
                urlText.textContent = __signinUrl + '/signin';
                urlText.style.color = '#67C23A';
            }
            if (statusText) statusText.style.display = 'none';
            return;
        }
    } catch (e) { /* 服务未启动 */ }

    // 服务未启动
    if (container) {
        container.innerHTML = '<div style="width:200px;height:200px;display:flex;align-items:center;justify-content:center;color:#909399;font-size:13px;border:1px dashed #dcdfe6;border-radius:8px;padding:16px;text-align:center;">请先启动签到服务</div>';
    }
    if (urlText) {
        urlText.innerHTML = '请在终端运行：<code style="background:#f5f7fa;padding:2px 6px;border-radius:3px;font-size:12px;">cd server && node server.js</code>';
        urlText.style.color = '#E6A23C';
    }
    if (statusText) statusText.style.display = 'block';
}

// 渲染二维码（免费 API）
function __renderQrCode(url) {
    const container = document.getElementById('qrcode');
    if (!container) return;
    container.innerHTML = '<img src="https://api.qrcode.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent(url) + '" alt="签到二维码" style="border-radius:8px;" onerror="this.style.display=\'none\';document.getElementById(\'qrcode-text\').style.display=\'block\';">'
        + '<div id="qrcode-text" style="display:none;font-size:12px;color:#909399;padding:20px;text-align:center;">二维码生成失败<br>请复制下方链接</div>';
}

// 刷新二维码
function refreshQrCode() {
    __detectSigninServer();
}

// 复制签到链接
function copySigninUrl() {
    if (!__signinUrl) return;
    const url = __signinUrl + '/signin';
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
            showNotify('链接已复制！');
        }).catch(() => __fallbackCopy(url));
    } else {
        __fallbackCopy(url);
    }
}

function __fallbackCopy(text) {
    const input = document.createElement('input');
    input.value = text;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    input.remove();
    showNotify('链接已复制！');
}

// 启动轮询
function __startPolling() {
    __stopPolling();
    __signinTimer = setInterval(async () => {
        try {
            const resp = await fetch('http://localhost:8080/api/pending');
            if (!resp.ok) return;
            const result = await resp.json();
            if (result.success && result.data && result.data.length > 0) {
                await __importPending(result.data);
            }
        } catch (e) { /* 服务未启动，忽略 */ }
    }, 3000);
}

// 停止轮询
function __stopPolling() {
    if (__signinTimer) {
        clearInterval(__signinTimer);
        __signinTimer = null;
    }
}

// 导入待签到人员
async function __importPending(pendingList) {
    if (!pendingList || pendingList.length === 0) return;

    const ids = pendingList.map(p => p.id);
    const employees = EmployeeManager.getAll();

    let addedCount = 0;
    pendingList.forEach(p => {
        const exists = employees.some(e => e.phone === p.phone);
        if (exists) return;

        const emp = {
            id: EmployeeManager.generateId(),
            name: p.name,
            phone: p.phone,
            department: p.department,
            position: p.position || '',
            status: '参与',
            won: false
        };
        if (p.avatar) emp.avatar = p.avatar;
        employees.push(emp);
        addedCount++;
    });

    if (addedCount > 0) {
        EmployeeManager.saveAll(employees);
        EmployeeManager.renderTable();
        updateStats();
        showNotify('已自动导入 ' + addedCount + ' 名签到人员！');

        try {
            await fetch('http://localhost:8080/api/pending/clear', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: ids })
            });
        } catch (e) {}
    } else {
        try {
            await fetch('http://localhost:8080/api/pending/clear', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: ids })
            });
        } catch (e) {}
    }

    __updatePendingCount();
}

// 更新待导入人数
async function __updatePendingCount() {
    try {
        const resp = await fetch('http://localhost:8080/api/pending');
        if (!resp.ok) return;
        const result = await resp.json();
        const statusEl = document.getElementById('signin-pending-status');
        const countEl = document.getElementById('pending-count');
        if (statusEl && countEl && result.data) {
            if (result.data.length > 0) {
                statusEl.style.display = 'block';
                countEl.textContent = result.data.length;
            } else {
                statusEl.style.display = 'none';
            }
        }
    } catch (e) {}
}

// 页面加载时检测签到服务
window.addEventListener('DOMContentLoaded', function() {
    setTimeout(() => {
        fetch('http://localhost:8080/api/health').then(resp => {
            if (resp.ok) {
                const btn = document.querySelector('.btn-signin');
                if (btn) btn.style.borderColor = 'rgba(103,194,58,0.6)';
            }
        }).catch(() => {});
    }, 2000);
});
