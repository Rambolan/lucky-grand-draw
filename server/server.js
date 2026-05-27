const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const os = require('os');

const app = express();
const PORT = 8080;
const PENDING_FILE = path.join(__dirname, 'pending.json');
const SIGNIN_STATUS_FILE = path.join(__dirname, 'signin-status.json');
const WIFI_CONFIG_FILE = path.join(__dirname, 'wifi-config.json');
const SIGNED_IN_PHONES_FILE = path.join(__dirname, 'signed-in-phones.json');

// 更宽松的 CORS：允许 file:// 协议的页面也能访问
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
// 提供签到表单的静态文件
app.use('/signin-assets', express.static(__dirname));
// 提供抽奖系统的静态文件（上级目录）
app.use(express.static(path.join(__dirname, '..')));

// 确保 pending.json 存在
if (!fs.existsSync(PENDING_FILE)) {
    fs.writeFileSync(PENDING_FILE, '[]', 'utf8');
}

// 确保 signin-status.json 存在（默认开启）
if (!fs.existsSync(SIGNIN_STATUS_FILE)) {
    fs.writeFileSync(SIGNIN_STATUS_FILE, JSON.stringify({ enabled: true }), 'utf8');
}

// 确保 wifi-config.json 存在（默认空）
if (!fs.existsSync(WIFI_CONFIG_FILE)) {
    fs.writeFileSync(WIFI_CONFIG_FILE, JSON.stringify({ ssid: '', password: '' }), 'utf8');
}

// 确保 signed-in-phones.json 存在（已签到手机号列表）
if (!fs.existsSync(SIGNED_IN_PHONES_FILE)) {
    fs.writeFileSync(SIGNED_IN_PHONES_FILE, JSON.stringify([]), 'utf8');
}

const upload = multer({ storage: multer.memoryStorage() });

// 读取签到开关状态
function _getSigninEnabled() {
    try {
        const raw = fs.readFileSync(SIGNIN_STATUS_FILE, 'utf8');
        const data = JSON.parse(raw);
        return data.enabled !== false;
    } catch (e) {
        return true; // 默认开启
    }
}

// 写入签到开关状态
function _setSigninEnabled(val) {
    fs.writeFileSync(SIGNIN_STATUS_FILE, JSON.stringify({ enabled: val }), 'utf8');
}

// 签到表单页面（根据开关状态显示不同内容）
app.get('/signin', (req, res) => {
    const enabled = _getSigninEnabled();
    if (!enabled) {
        res.send(`
            <!DOCTYPE html>
            <html lang="zh-CN">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>签到已关闭</title>
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
                <style>
                    * { margin:0; padding:0; box-sizing:border-box; }
                    body { font-family: 'PingFang SC','Microsoft YaHei',sans-serif; background: linear-gradient(135deg,#1a1a2e,#16213e); min-height:100vh; display:flex; align-items:center; justify-content:center; color:#fff; }
                    .closed-box { text-align:center; padding:40px; }
                    .closed-icon { font-size:64px; color:#E6A23C; margin-bottom:20px; }
                    .closed-title { font-size:24px; font-weight:700; margin-bottom:12px; color:#fff; }
                    .closed-desc { font-size:15px; color:rgba(255,255,255,0.6); }
                </style>
            </head>
            <body>
                <div class="closed-box">
                    <div class="closed-icon"><i class="fa-solid fa-ban"></i></div>
                    <div class="closed-title">系统已关闭扫码签到</div>
                    <div class="closed-desc">请联系管理员开启签到功能</div>
                </div>
            </body>
            </html>
        `);
        return;
    }
    res.sendFile(path.join(__dirname, 'signin.html'));
});

// 签到开关 API（桌面端调用）
app.get('/api/signin-status', (req, res) => {
    res.json({ enabled: _getSigninEnabled() });
});

app.post('/api/signin-status', express.json(), (req, res) => {
    const { enabled } = req.body;
    if (enabled === undefined) return res.json({ success: false });
    _setSigninEnabled(Boolean(enabled));
    res.json({ success: true, enabled: Boolean(enabled) });
});

// ========== Wi-Fi 配置 API ==========
// 读取 Wi-Fi 配置（签到页和桌面端都调用）
app.get('/api/wifi-config', (req, res) => {
    try {
        const raw = fs.readFileSync(WIFI_CONFIG_FILE, 'utf8');
        res.json(JSON.parse(raw));
    } catch (e) {
        res.json({ ssid: '', password: '' });
    }
});

// 写入 Wi-Fi 配置（仅桌面端调用）
app.post('/api/wifi-config', express.json(), (req, res) => {
    try {
        const { ssid, password } = req.body;
        fs.writeFileSync(WIFI_CONFIG_FILE, JSON.stringify({ ssid: ssid || '', password: password || '' }), 'utf8');
        res.json({ success: true });
    } catch (e) {
        res.json({ success: false });
    }
});

// 提交签到信息
app.post('/api/signin', upload.single('avatar'), (req, res) => {
    try {
        const { name, phone, department, position } = req.body;
        if (!name || !phone) {
            return res.json({ success: false, message: '姓名和手机号为必填项' });
        }

        const phoneTrimmed = phone.trim();

        // 查重：检查 pending.json（待导入）
        let pending = [];
        try {
            pending = JSON.parse(fs.readFileSync(PENDING_FILE, 'utf8') || '[]');
        } catch (e) { pending = []; }
        if (pending.some(p => p.phone === phoneTrimmed)) {
            return res.json({ success: false, duplicate: true, message: '您已签到，无需再次签到' });
        }

        // 查重：检查 signed-in-phones.json（已导入）
        let signedInPhones = [];
        try {
            signedInPhones = JSON.parse(fs.readFileSync(SIGNED_IN_PHONES_FILE, 'utf8') || '[]');
        } catch (e) { signedInPhones = []; }
        if (signedInPhones.includes(phoneTrimmed)) {
            return res.json({ success: false, duplicate: true, message: '您已签到，无需再次签到' });
        }

        const record = {
            id: Date.now(),
            name: name.trim(),
            phone: phoneTrimmed,
            department: (department || '').trim(),
            position: (position || '').trim(),
            avatar: null,
            submittedAt: new Date().toLocaleString('zh-CN')
        };

        if (req.file) {
            const base64 = req.file.buffer.toString('base64');
            const mime = req.file.mimetype || 'image/jpeg';
            record.avatar = 'data:' + mime + ';base64,' + base64;
        }

        pending.push(record);
        fs.writeFileSync(PENDING_FILE, JSON.stringify(pending, null, 2), 'utf8');
        res.json({ success: true, message: '签到成功！感谢参与抽奖。' });
    } catch (err) {
        console.error('提交失败：', err);
        res.json({ success: false, message: '服务器错误，请重试' });
    }
});

// 桌面端轮询接口 
app.get('/api/pending', (req, res) => {
    try {
        const raw = fs.readFileSync(PENDING_FILE, 'utf8');
        const pending = JSON.parse(raw || '[]');
        res.json({ success: true, data: pending });
    } catch (e) {
        res.json({ success: true, data: [] });
    }
});

// 桌面端确认导入后清除已导入的记录 
app.post('/api/pending/clear', express.json(), (req, res) => {
    try {
        const { ids } = req.body;
        let pending = JSON.parse(fs.readFileSync(PENDING_FILE, 'utf8') || '[]');
        pending = pending.filter(item => !ids.includes(item.id));
        fs.writeFileSync(PENDING_FILE, JSON.stringify(pending, null, 2), 'utf8');
        res.json({ success: true });
    } catch (e) {
        res.json({ success: false });
    }
});

// 健康检查（返回本机 IP） 
app.get('/api/health', (req, res) => {
    const interfaces = os.networkInterfaces();
    const ips = [];
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                ips.push(iface.address);
            }
        }
    }
    res.json({ ok: true, time: new Date().toISOString(), ips: ips });
});

// 查询手机号是否已签到
app.post('/api/signed-in/check', express.json(), (req, res) => {
    try {
        const { phone } = req.body;
        if (!phone) return res.json({ signedIn: false });
        const signedInPhones = JSON.parse(fs.readFileSync(SIGNED_IN_PHONES_FILE, 'utf8') || '[]');
        res.json({ signedIn: signedInPhones.includes(phone.trim()) });
    } catch (e) {
        res.json({ signedIn: false });
    }
});

// 导入后，将手机号加入已签到列表（桌面端调用）
app.post('/api/signed-in/add', express.json(), (req, res) => {
    try {
        const { phones } = req.body;
        if (!Array.isArray(phones) || phones.length === 0) return res.json({ success: true });
        let signedInPhones = [];
        try {
            signedInPhones = JSON.parse(fs.readFileSync(SIGNED_IN_PHONES_FILE, 'utf8') || '[]');
        } catch (e) { signedInPhones = []; }
        phones.forEach(p => {
            const trimmed = p.trim();
            if (trimmed && !signedInPhones.includes(trimmed)) {
                signedInPhones.push(trimmed);
            }
        });
        fs.writeFileSync(SIGNED_IN_PHONES_FILE, JSON.stringify(signedInPhones, null, 2), 'utf8');
        res.json({ success: true });
    } catch (e) {
        res.json({ success: false });
    }
});

app.listen(PORT, '0.0.0.0', () => {
    const interfaces = os.networkInterfaces();
    const ips = [];
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                ips.push(iface.address);
            }
        }
    }
    console.log('========================================');
    console.log('  签到服务已启动');
    console.log('  本地访问： http://localhost:' + PORT + '/signin');
    ips.forEach(ip => {
        console.log('  局域网访问： http://' + ip + ':' + PORT + '/signin');
    });
    console.log('========================================');
});
