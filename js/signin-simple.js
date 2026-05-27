// ========== 签到功能（设置页面内嵌版）==========

let _signinTimer = null;
let _signinUrl = '';
let _signinEnabled = true;

// ========== localStorage 持久化 ==========
function _loadSigninUrl() {
    try {
        const saved = localStorage.getItem('signin_url');
        if (saved) { _signinUrl = saved; return true; }
    } catch (e) {}
    _signinUrl = 'http://localhost:8080';
    return false;
}

function _saveSigninUrl() {
    try { localStorage.setItem('signin_url', _signinUrl); } catch (e) {}
}

_loadSigninUrl();

// ========== 浮动二维码：拖拽移动 + 缩放 ==========
let _qrDraging = false;
let _qrResizing = false;
let _qrDragOffset = { x: 0, y: 0 };
let _qrResizeStart = { x: 0, y: 0, w: 0, h: 0 };

function _initQrFloat() {
    const el = document.getElementById('lottery-qrcode-float');
    if (!el) return;

    // 将二维码移到 body 下，避免父元素堆叠上下文导致 z-index 失效
    if (el.parentNode !== document.body) {
        document.body.appendChild(el);
    }

    // 初始位置：从 localStorage 恢复位置和尺寸
    _migrateQrPos();
    const saved = localStorage.getItem('qr_pos');
    let needReset = false;
    if (saved) {
        try {
            const data = JSON.parse(saved);
            if (data.xRatio === undefined) {
                needReset = true;
            } else {
                const pos = _calcQrPosition(data);
                if (pos) {
                    el.style.left = pos.left + 'px';
                    el.style.top  = pos.top  + 'px';
                    el.style.right = 'auto';
                    el.style.bottom = 'auto';
                    if (pos.width) {
                        el.style.width = pos.width + 'px';
                        const img = document.getElementById('lottery-qrcode-img');
                        if (img) { img.style.width = (pos.width - 16) + 'px'; img.style.height = (pos.width - 16) + 'px'; }
                    }
                }
            }
        } catch (e) {
            needReset = true;
        }
    } else {
        needReset = true;
    }
    if (needReset) _resetQrPosition(el);

    // 拖拽移动（mousedown 在二维码标题栏区域触发）
    el.addEventListener('mousedown', function(e) {
        // 点击缩放手柄不启动移动
        if (e.target.closest('#qr-resize-handle')) return;

        _qrDraging = true;
        const rect = el.getBoundingClientRect();
        _qrDragOffset.x = e.clientX - rect.left;
        _qrDragOffset.y = e.clientY - rect.top;
        el.style.transition = 'none';
        e.preventDefault();
    });

    document.addEventListener('mousemove', function(e) {
        if (_qrDraging) {
            let nx = e.clientX - _qrDragOffset.x;
            let ny = e.clientY - _qrDragOffset.y;
            nx = Math.max(0, Math.min(nx, window.innerWidth - el.offsetWidth));
            ny = Math.max(0, Math.min(ny, window.innerHeight - el.offsetHeight));
            el.style.left = nx + 'px';
            el.style.top = ny + 'px';
            el.style.right = 'auto';
            el.style.bottom = 'auto';
        }
        if (_qrResizing) {
            const dx = e.clientX - _qrResizeStart.x;
            const dy = e.clientY - _qrResizeStart.y;
            const newW = Math.max(80, Math.min(_qrResizeStart.w + dx, 300));
            el.style.width = newW + 'px';
            const img = document.getElementById('lottery-qrcode-img');
            if (img) {
                img.style.width = (newW - 16) + 'px';
                img.style.height = (newW - 16) + 'px';
            }
        }
    });

    document.addEventListener('mouseup', function() {
        if (_qrDraging) {
            _qrDraging = false;
            el.style.transition = '';
            _saveQrState(el);
        }
        if (_qrResizing) {
            _qrResizing = false;
            _saveQrState(el);
        }
    });

    // 右下角缩放手柄
    const handle = document.getElementById('qr-resize-handle');
    if (handle) {
        handle.addEventListener('mousedown', function(e) {
            e.preventDefault();
            e.stopPropagation();
            _qrResizing = true;
            _qrDraging = false;
            _qrResizeStart.x = e.clientX;
            _qrResizeStart.y = e.clientY;
            _qrResizeStart.w = el.offsetWidth;
            _qrResizeStart.h = el.offsetHeight;
        });
    }

    // 窗口大小变化时，按保存的相对位置百分比重新计算位置
    let _qrResizeTimer = null;
    window.addEventListener('resize', function() {
        if (_qrResizeTimer) clearTimeout(_qrResizeTimer);
        _qrResizeTimer = setTimeout(_constrainQrPosition, 150);
    });

    // 全屏变化事件
    document.addEventListener('fullscreenchange', function() {
        setTimeout(_constrainQrPosition, 300);
    });
}

// 保存二维码相对位置百分比和尺寸到 localStorage
function _saveQrState(el) {
    if (!el || el.offsetWidth === 0) return;
    try {
        const rect = el.getBoundingClientRect();
        const xRatio = rect.left / Math.max(1, window.innerWidth - rect.width);
        const yRatio = rect.top  / Math.max(1, window.innerHeight - rect.height);
        localStorage.setItem('qr_pos', JSON.stringify({
            xRatio: Math.max(0, Math.min(1, xRatio)),
            yRatio: Math.max(0, Math.min(1, yRatio)),
            width: el.offsetWidth || 0,
            height: Math.round(rect.height) // 保存实际高度，恢复时用于准确计算
        }));
    } catch (e) {}
}

// 根据保存的相对百分比计算当前应处的像素位置
function _calcQrPosition(data) {
    const el = document.getElementById('lottery-qrcode-float');
    if (!el || !data) return null;
    const w = data.width || el.offsetWidth || 120;
    // 优先用保存的高度，再用实际高度，最后兜底 140
    const h = data.height || el.offsetHeight || 140;
    const maxLeft = Math.max(0, window.innerWidth  - w);
    const maxTop  = Math.max(0, window.innerHeight - h);
    return {
        left: Math.round((data.xRatio || 0) * maxLeft),
        top:  Math.round((data.yRatio || 0) * maxTop),
        width: w
    };
}

// 兼容旧格式：如果 localStorage 里是 left/top 格式，转换成 xRatio/yRatio
function _migrateQrPos() {
    try {
        const saved = localStorage.getItem('qr_pos');
        if (!saved) return;
        const data = JSON.parse(saved);
        if (data.left !== undefined && data.xRatio === undefined) {
            // 旧格式，转换
            const w = data.width || 120;
            const h = data.height || 140;
            const maxLeft = Math.max(1, window.innerWidth  - w);
            const maxTop  = Math.max(1, window.innerHeight - h);
            localStorage.setItem('qr_pos', JSON.stringify({
                xRatio: Math.max(0, Math.min(1, (data.left || 0) / maxLeft)),
                yRatio: Math.max(0, Math.min(1, (data.top  || 0) / maxTop)),
                width: data.width || 0
            }));
        }
    } catch (e) {}
}

// 约束二维码在可视区域内（窗口变化或全屏切换时调用）
function _constrainQrPosition() {
    const el = document.getElementById('lottery-qrcode-float');
    if (!el || el.style.display === 'none') return;
    try {
        const data = JSON.parse(localStorage.getItem('qr_pos') || '{}');
        if (data.xRatio === undefined) return; // 还没有保存过位置
        const pos = _calcQrPosition(data);
        if (!pos) return;
        el.style.left = pos.left + 'px';
        el.style.top  = pos.top  + 'px';
        el.style.right  = 'auto';
        el.style.bottom = 'auto';
    } catch (e) {}
}

// 重置二维码位置到右上角（统一用 left/top 定位）
function _resetQrPosition(el) {
    const w = el.offsetWidth || 120;
    const h = 140; // 默认高度（Wi-Fi 信息区 + 二维码）
    el.style.left = (window.innerWidth - w - 20) + 'px';
    el.style.top = '20px';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    // 立即保存重置后的位置到 localStorage（元素可能不可见，手动计算写入）
    try {
        const maxLeft = Math.max(1, window.innerWidth - w);
        const maxTop  = Math.max(1, window.innerHeight - h);
        localStorage.setItem('qr_pos', JSON.stringify({
            xRatio: Math.max(0, Math.min(1, (window.innerWidth - w - 20) / maxLeft)),
            yRatio: Math.max(0, Math.min(1, 20 / maxTop)),
            width: w,
            height: h
        }));
    } catch (e) {}
}

// ========== 签到开关 ==========

async function _loadSigninStatus() {
    try {
        const resp = await fetch(_signinUrl + '/api/signin-status');
        if (resp.ok) {
            const data = await resp.json();
            _signinEnabled = data.enabled !== false;
        }
    } catch (e) { _signinEnabled = true; }
    _updateToggleUI();
}

function _updateToggleUI() {
    const toggle = document.getElementById('signin-toggle');
    const bg = document.getElementById('signin-toggle-bg');
    const dot = document.getElementById('signin-toggle-dot');
    if (toggle) toggle.checked = _signinEnabled;
    if (bg) bg.style.background = _signinEnabled ? '#67C23A' : '#dcdfe6';
    if (dot) dot.style.left = _signinEnabled ? '20px' : '2px';
}

async function toggleSigninSwitch(checked) {
    _signinEnabled = checked;
    _updateToggleUI();
    try {
        await fetch(_signinUrl + '/api/signin-status', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled: checked })
        });
    } catch (e) {}
    _updateFloatQrVisibility();
    showNotify(checked ? '扫码签到已开启' : '扫码签到已关闭', checked ? 'success' : 'warning');
}

function _updateFloatQrVisibility() {
    const el = document.getElementById('lottery-qrcode-float');
    if (!el) return;
    const isLotteryPage = !!document.getElementById('page-lottery')?.classList.contains('active');
    const show = isLotteryPage && _signinEnabled && _signinUrl && _signinUrl !== 'http://localhost:8080';
    el.style.display = show ? 'block' : 'none';
    // 显示时加载 Wi-Fi 信息，并约束位置在可视区内
    if (show) {
        _loadQrWifiInfo();
        // 用 rAF 确保元素已渲染后再约束位置
        requestAnimationFrame(() => _constrainQrPosition());
    }
}

// ========== 服务端检测 ==========

async function _detectServer() {
    const container = document.getElementById('settings-signin');
    const urlDisplay = document.getElementById('settings-signin-url');
    const statusEl = document.getElementById('settings-signin-status');

    try {
        const resp = await fetch(_signinUrl + '/api/health');
        if (resp.ok) {
            const data = await resp.json();
            const ip = (data.ips && data.ips.length > 0) ? data.ips[0] : 'localhost';
            _signinUrl = 'http://' + ip + ':8080';
            _saveSigninUrl();
            _renderQrCode(_signinUrl + '/signin');
            _updateFloatQrCode(_signinUrl + '/signin');
            await _loadSigninStatus();
            _updateFloatQrVisibility();
            if (urlDisplay) {
                urlDisplay.textContent = '签到地址：' + _signinUrl + '/signin';
                urlDisplay.style.color = '#67C23A';
            }
            if (statusEl) {
                statusEl.style.color = '#67C23A';
                statusEl.innerHTML = '<i class="fa-solid fa-circle-check"></i> 签到服务已连接';
            }
            return;
        }
    } catch (e) {}

    // 服务未启动，但有缓存 URL 仍显示二维码
    if (_signinUrl && _signinUrl !== 'http://localhost:8080') {
        _renderQrCode(_signinUrl + '/signin');
        _updateFloatQrCode(_signinUrl + '/signin');
        _updateFloatQrVisibility();
        if (urlDisplay) {
            urlDisplay.textContent = '签到地址：' + _signinUrl + '/signin';
            urlDisplay.style.color = '#E6A23C';
        }
        if (statusEl) {
            statusEl.style.color = '#E6A23C';
            statusEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> 签到服务未响应，但二维码仍可用';
        }
    } else {
        if (container) {
            container.innerHTML = '<div style="width:200px;height:200px;display:flex;align-items:center;justify-content:center;color:#909399;font-size:13px;border:1px dashed #dcdfe6;border-radius:8px;padding:16px;text-align:center;">请先启动签到服务</div>';
        }
        if (statusEl) {
            statusEl.style.color = '#909399';
            statusEl.innerHTML = '请先在终端运行：<code style="background:#f5f7fa;padding:2px 6px;border-radius:3px;font-size:12px;">cd server && node server.js</code>';
        }
    }
}

function _renderQrCode(url) {
    const container = document.getElementById('settings-signin');
    if (!container) return;
    container.innerHTML = '<img src="https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent(url) + '" alt="签到二维码" style="border-radius:8px;" onerror="this.style.display=\'none\';document.getElementById(\'qrcode-text\').style.display=\'block\';">'
        + '<div id="qrcode-text" style="display:none;font-size:12px;color:#909399;padding:20px;text-align:center;">二维码生成失败<br>请复制下方链接手动生成</div>';
}

function _updateFloatQrCode(url) {
    const img = document.getElementById('lottery-qrcode-img');
    if (img) {
        img.src = 'https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent(url);
    }
}

function refreshQrCode() { _detectServer(); }

function copySigninUrlSettings() { copySigninUrl(); }
function refreshSigninSettings() { refreshQrCode(); }

function copySigninUrl() {
    if (!_signinUrl) return;
    const url = _signinUrl + '/signin';
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
            showNotify('链接已复制！');
        }).catch(() => _fallbackCopy(url));
    } else {
        _fallbackCopy(url);
    }
}

function _fallbackCopy(text) {
    const input = document.createElement('input');
    input.value = text;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    input.remove();
    showNotify('链接已复制！');
}

// ========== 轮询 ==========

function _startPolling() {
    _stopPolling();
    _signinTimer = setInterval(async () => {
        try {
            const resp = await fetch(_signinUrl + '/api/pending');
            if (!resp.ok) return;
            const result = await resp.json();
            if (result.success && result.data && result.data.length > 0) {
                await _importPending(result.data);
            }
        } catch (e) {}
    }, 3000);
}

function _stopPolling() {
    if (_signinTimer) { clearInterval(_signinTimer); _signinTimer = null; }
}

async function _importPending(pendingList) {
    if (!pendingList || pendingList.length === 0) return;
    const ids = pendingList.map(p => p.id);
    const employees = EmployeeManager.getAll();
    let addedCount = 0;
    pendingList.forEach(p => {
        if (employees.some(e => e.phone === p.phone)) return;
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
    }

    // 无论是否有新增，都清除 pending 并同步手机号到服务端已签到列表
    try {
        await fetch(_signinUrl + '/api/pending/clear', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: ids })
        });
        // 把这些手机号加入已签到列表，防止重复签到
        const phones = [...new Set(pendingList.map(p => p.phone))];
        await fetch(_signinUrl + '/api/signed-in/add', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phones: phones })
        });
    } catch (e) {}
    _updatePendingCount();
}

async function _updatePendingCount() {
    try {
        const resp = await fetch(_signinUrl + '/api/pending');
        if (!resp.ok) return;
        const result = await resp.json();
        const statusEl = document.getElementById('settings-pending-status');
        const countEl = document.getElementById('settings-pending-count');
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

// ========== 页面加载初始化 ==========

window.addEventListener('DOMContentLoaded', function() {
    _initQrFloat();

    // 优先用相对路径自动检测服务器 IP（页面通过 http:// 访问时生效）
    fetch('/api/health', { signal: AbortSignal.timeout(3000) })
        .then(resp => resp.ok ? resp.json() : null)
        .then(data => {
            if (data && data.ips && data.ips.length > 0) {
                const ip = data.ips[0];
                _signinUrl = 'http://' + ip + ':8080';
                _saveSigninUrl();
                _renderQrCode(_signinUrl + '/signin');
                _updateFloatQrCode(_signinUrl + '/signin');
                _updateFloatQrVisibility();
                const urlDisplay = document.getElementById('settings-signin-url');
                if (urlDisplay) {
                    urlDisplay.textContent = '签到地址：' + _signinUrl + '/signin';
                    urlDisplay.style.color = '#67C23A';
                }
                _loadSigninStatus().then(() => _updateFloatQrVisibility());
                _startPolling();
                setInterval(_detectServer, 10000);
                // 监听页面切换
                const lotteryPage = document.getElementById('page-lottery');
                if (lotteryPage) {
                    new MutationObserver(_updateFloatQrVisibility).observe(lotteryPage, { attributes: true, attributeFilter: ['class'] });
                }
                _loadWifiConfig();
                return; // 自动检测成功，跳过 _detectServer
            }
            _fallbackDetect();
        })
        .catch(() => _fallbackDetect());

    function _fallbackDetect() {
        if (_signinUrl && _signinUrl !== 'http://localhost:8080') {
            _renderQrCode(_signinUrl + '/signin');
            _updateFloatQrCode(_signinUrl + '/signin');
        }
        _detectServer();
        _startPolling();
        setInterval(_detectServer, 10000);
        const lotteryPage = document.getElementById('page-lottery');
        if (lotteryPage) {
            new MutationObserver(_updateFloatQrVisibility).observe(lotteryPage, { attributes: true, attributeFilter: ['class'] });
        }
        _loadWifiConfig();
    }
});

// ========== Wi-Fi 配置 ==========
async function _loadWifiConfig() {
    try {
        const resp = await fetch(_signinUrl + '/api/wifi-config');
        if (resp.ok) {
            const data = await resp.json();
            const ssidInput = document.getElementById('settings-wifi-ssid');
            const pwdInput = document.getElementById('settings-wifi-password');
            if (ssidInput) ssidInput.value = data.ssid || '';
            if (pwdInput) pwdInput.value = data.password || '';
        }
    } catch (e) {}
}

async function saveWifiConfig() {
    const ssid = document.getElementById('settings-wifi-ssid')?.value.trim() || '';
    const password = document.getElementById('settings-wifi-password')?.value || '';
    try {
        const resp = await fetch(_signinUrl + '/api/wifi-config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ssid, password })
        });
        const result = await resp.json();
        if (result.success) {
            showNotify('Wi-Fi 配置已保存，签到页将提示连接该 Wi-Fi', 'success');
        } else {
            showNotify('保存失败', 'warning');
        }
    } catch (e) {
        showNotify('保存失败，请确认签到服务已启动', 'warning');
    }
}

// ========== 抽奖大厅浮动二维码 Wi-Fi 信息 ==========
// 加载并在浮动二维码上显示 Wi-Fi 信息
async function _loadQrWifiInfo() {
    const infoEl = document.getElementById('qr-wifi-info');
    const ssidEl = document.getElementById('qr-wifi-ssid');
    const pwdEl  = document.getElementById('qr-wifi-pwd');
    if (!infoEl || !ssidEl || !pwdEl) return;

    try {
        const resp = await fetch(_signinUrl + '/api/wifi-config');
        if (!resp.ok) throw new Error('fetch failed');
        const data = await resp.json();
        if (data.ssid) {
            ssidEl.textContent = 'Wi-Fi：' + data.ssid;
            pwdEl.textContent = '密码：' + (data.password || '无密码');
            infoEl.style.display = 'block';
        } else {
            // 未配置 Wi-Fi，显示提示
            ssidEl.textContent = '暂无 Wi-Fi 信息';
            pwdEl.textContent = '请联系管理员配置';
            infoEl.style.display = 'block';
        }
    } catch (e) {
        // 服务不可达，隐藏 Wi-Fi 信息区
        infoEl.style.display = 'none';
    }
}
