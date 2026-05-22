// ========== 自定义弹窗（替代 alert/confirm）==========
function showToast(msg, title = '提示') {
    const titleEl = document.getElementById('toast-title');
    const msgEl = document.getElementById('toast-message');
    if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${title}`;
    if (msgEl) msgEl.textContent = msg;
    const modal = document.getElementById('toast-modal');
    if (modal) modal.classList.add('active');
}
function closeToast() {
    const modal = document.getElementById('toast-modal');
    if (modal) modal.classList.remove('active');
}

// 点击遮罩层关闭 toast
document.addEventListener('click', function(e) {
    if (e.target.classList && e.target.classList.contains('modal') && e.target.id === 'toast-modal') {
        closeToast();
    }
});

let _confirmCallback = null;
function showConfirm(msg, onConfirm, title = '确认') {
    const titleEl = document.getElementById('confirm-title');
    const msgEl = document.getElementById('confirm-message');
    if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-circle-question"></i> ${title}`;
    if (msgEl) msgEl.textContent = msg;
    _confirmCallback = onConfirm || null;
    const modal = document.getElementById('confirm-modal');
    if (modal) modal.classList.add('active');
}
function closeConfirm(ok) {
    const modal = document.getElementById('confirm-modal');
    if (modal) modal.classList.remove('active');
    if (ok && typeof _confirmCallback === 'function') _confirmCallback();
    _confirmCallback = null;
}

// 点击遮罩层关闭 confirm
document.addEventListener('click', function(e) {
    if (e.target.classList && e.target.classList.contains('modal') && e.target.id === 'confirm-modal') {
        closeConfirm(false);
    }
});

// ========== 数据存储模块 ==========
// 使用localStorage实现数据持久化
console.log('[storage.js] version: 2026-05-15-v3 loaded');

const Storage = {
    KEYS: {
        EMPLOYEES: 'lucky-draw-employees',
        PRIZES: 'lucky-draw-prizes',
        ROUNDS: 'lucky-draw-rounds',
        WINNERS: 'lucky-draw-winners',
        CURRENT_ROUND: 'lucky-draw-current-round'
    },

    // ========== 员工数据 ==========
    saveEmployees: function(employees) {
        try {
            localStorage.setItem(this.KEYS.EMPLOYEES, JSON.stringify(employees));
        } catch (e) {
            console.error('保存员工数据失败:', e);
        }
    },

    loadEmployees: function() {
        try {
            const data = localStorage.getItem(this.KEYS.EMPLOYEES);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('加载员工数据失败:', e);
            return [];
        }
    },

    // ========== 奖品数据 ==========
    savePrizes: function(prizes) {
        try {
            localStorage.setItem(this.KEYS.PRIZES, JSON.stringify(prizes));
        } catch (e) {
            console.error('保存奖品数据失败:', e);
        }
    },

    loadPrizes: function() {
        try {
            const data = localStorage.getItem(this.KEYS.PRIZES);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('加载奖品数据失败:', e);
            return [];
        }
    },

    // ========== 轮次数据 ==========
    saveRounds: function(rounds) {
        try {
            localStorage.setItem(this.KEYS.ROUNDS, JSON.stringify(rounds));
        } catch (e) {
            console.error('保存轮次数据失败:', e);
        }
    },

    loadRounds: function() {
        try {
            const data = localStorage.getItem(this.KEYS.ROUNDS);
            if (!data) return [];
            const rounds = JSON.parse(data);
            // 按轮次顺序排序（返回新数组，不修改原数据）
            return [...rounds].sort((a, b) => a.order - b.order);
        } catch (e) {
            console.error('加载轮次数据失败:', e);
            return [];
        }
    },

    // ========== 中奖记录 ==========
    saveWinners: function(winners) {
        try {
            localStorage.setItem(this.KEYS.WINNERS, JSON.stringify(winners));
        } catch (e) {
            console.error('保存中奖记录失败:', e);
        }
    },

    loadWinners: function() {
        try {
            const data = localStorage.getItem(this.KEYS.WINNERS);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('加载中奖记录失败:', e);
            return [];
        }
    },

    // ========== 当前轮次索引 ==========
    saveCurrentRoundIndex: function(index) {
        localStorage.setItem(this.KEYS.CURRENT_ROUND, index.toString());
    },

    loadCurrentRoundIndex: function() {
        const data = localStorage.getItem(this.KEYS.CURRENT_ROUND);
        return data ? parseInt(data) : 0;
    },

    // ========== 当前页面 ==========
    saveCurrentPage: function(pageName) {
        localStorage.setItem('lucky-draw-current-page', pageName);
    },

    loadCurrentPage: function() {
        return localStorage.getItem('lucky-draw-current-page') || 'lottery';
    },

    // ========== 清空所有数据 ==========
    clearAll: function() {
        Object.values(this.KEYS).forEach(key => {
            localStorage.removeItem(key);
        });
        localStorage.removeItem('lucky-draw-current-page');
    },

    // ========== 导出所有数据 ==========
    exportAll: function() {
        return {
            employees: this.loadEmployees(),
            prizes: this.loadPrizes(),
            rounds: this.loadRounds(),
            winners: this.loadWinners()
        };
    },

    // ========== 导入所有数据 ==========
    importAll: function(data) {
        if (data.employees) this.saveEmployees(data.employees);
        if (data.prizes) this.savePrizes(data.prizes);
        if (data.rounds) this.saveRounds(data.rounds);
        if (data.winners) this.saveWinners(data.winners);
    }
};
