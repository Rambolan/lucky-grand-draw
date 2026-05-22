// ========== 抽奖逻辑模块 ==========

const LotteryManager = {
    isRolling: false,
    rollInterval: null,
    winners: [],
    roundCompleted: false,  // 当前轮次是否已抽完，等待手动切换下一轮

    // 初始化
    init: function() {
        this.winners = Storage.loadWinners();

        // 迁移旧格式（employee/prize 是对象）→ 新格式（employeeId/prizeId 是数字）
        let migrated = false;
        this.winners = this.winners.map(w => {
            if (w.employee && w.employee.id) {
                // 旧格式，需要迁移
                migrated = true;
                return {
                    employeeId: w.employee.id,
                    prizeId: w.prize && w.prize.id ? w.prize.id : null,
                    time: w.time,
                    roundId: w.roundId
                };
            }
            return w; // 已是新格式，原样返回
        });

        if (migrated) {
            Storage.saveWinners(this.winners);
        }

        // 刷新后根据当前轮次实际状态恢复 roundCompleted
        const currentRound = RoundManager.getCurrent();
        if (currentRound && currentRound.completed) {
            const currentRoundWinnersCount = this.winners.filter(w => w.roundId === currentRound.id).length;
            if (currentRoundWinnersCount >= currentRound.drawCount) {
                this.roundCompleted = true;
            }
        }
    },

    // 获取可参与员工（状态为"参与"且未中奖）
    getAvailableEmployees: function() {
        const employees = EmployeeManager.getAll();
        const wonIds = new Set(this.winners.map(w => {
            // 兼容旧格式（employee 是对象）和新格式（employeeId 是数字）
            const emp = w.employee;
            return emp ? emp.id : w.employeeId;
        }).filter(Boolean));
        return employees.filter(emp => emp.status === '参与' && !wonIds.has(emp.id));
    },

    // 获取当前轮次关联的奖品
    getAvailablePrizes: function() {
        const currentRound = RoundManager.getCurrent();
        if (!currentRound) {
            return PrizeManager.getAll();
        }

        // 返回当前轮次关联的奖品（检查 prizeIds 或 roundId）
        const prizeIds = currentRound.prizeIds || [];
        return PrizeManager.getAll().filter(p => {
            const idMatch = prizeIds.map(String).includes(String(p.id));
            const roundMatch = p.roundId == currentRound.id;
            return idMatch || roundMatch;
        });
    },

    /**
     * 获取当前轮次的抽取人数（= 轮次独立设置的 drawCount）
     */
    getRoundDrawCount: function() {
        const currentRound = RoundManager.getCurrent();
        if (!currentRound) return 1;

        const drawCount = parseInt(currentRound.drawCount) || 1;

        console.log('[Lottery] 轮次:', currentRound.name,
            '| 抽取人数:', drawCount);

        return drawCount;
    },

    // 开始抽奖
    start: function() {
        const currentRound = RoundManager.getCurrent();
        if (!currentRound) {
            showToast('请先在抽奖管理中设置轮次！', '提示');
            return false;
        }
        if (currentRound.completed) {
            showToast(`「${currentRound.name}」已完成！\n请切换到其他轮次。`, '提示');
            return false;
        }

        const availableEmployees = this.getAvailableEmployees();
        const availablePrizes = this.getAvailablePrizes();

        // 抽取人数 = 当前轮次独立设置的 drawCount
        const maxWinners = this.getRoundDrawCount();
        
        if (availableEmployees.length === 0) {
            showToast('没有可参与抽奖的员工！\n所有员工都已中奖或设置为"不参与"。', '提示');
            return false;
        }

        if (availablePrizes.length === 0) {
            showToast('没有可抽取的奖品！\n请先在奖品管理中添加奖品。', '提示');
            return false;
        }

        // 检查参与人数是否足够
        if (availableEmployees.length < maxWinners) {
            showToast(`当前轮次需抽取 ${maxWinners} 人，但仅剩 ${availableEmployees.length} 名员工可参与抽奖。\n不能抽取，请前往抽奖管理设置合适的抽取人数`, '提示');
            return false;
        }

        this.isRolling = true;
        this.updateButton();

        // 名单滚动模式
        const display = document.getElementById('lottery-display');
        display.classList.add('rolling');

        // 快速切换员工（显示 maxWinners 个）
        this.rollInterval = setInterval(() => {
            const randomEmps = [];
            for (let i = 0; i < maxWinners; i++) {
                randomEmps.push(availableEmployees[Math.floor(Math.random() * availableEmployees.length)]);
            }
            this.displayEmployees(randomEmps);
        }, 100);

        return true;
    },

    // 停止抽奖
    stop: function() {
        this.isRolling = false;
        const availableEmployees = this.getAvailableEmployees();
        const currentRound = RoundManager.getCurrent();

        // 抽取人数 = 当前轮次关联奖品的 quantity 总和（统一方法）
        const maxWinners = this.getRoundDrawCount();
        
        if (availableEmployees.length === 0) {
            return;
        }

        // 确定中奖者
        // 人数足够时保证不重复；人数不足时允许重复中奖
        const winners = [];
        if (availableEmployees.length >= maxWinners) {
            const availableEmps = [...availableEmployees];
            for (let i = 0; i < maxWinners; i++) {
                const randomIndex = Math.floor(Math.random() * availableEmps.length);
                winners.push(availableEmps[randomIndex]);
                availableEmps.splice(randomIndex, 1);
            }
        } else {
            for (let i = 0; i < maxWinners; i++) {
                winners.push(availableEmployees[Math.floor(Math.random() * availableEmployees.length)]);
            }
        }

        // 停止滚动
        clearInterval(this.rollInterval);
        const display = document.getElementById('lottery-display');
        display.classList.remove('rolling');
        this.displayEmployees(winners);

        // 处理每个中奖者
        const roundPrizes = this.getAvailablePrizes();
        winners.forEach(winner => {
            // 标记为已中奖
            winner.won = true;
            const employees = EmployeeManager.getAll();
            const empIndex = employees.findIndex(e => e.id === winner.id);
            if (empIndex >= 0) {
                employees[empIndex] = winner;
                EmployeeManager.saveAll(employees);
            }

            // 随机分配一个关联奖品
            if (roundPrizes.length > 0) {
                const prize = roundPrizes[Math.floor(Math.random() * roundPrizes.length)];

                // 记录中奖信息（只存 ID，避免 base64 数据撑爆 localStorage）
                const winnerRecord = {
                    employeeId: winner.id,
                    prizeId: prize.id,
                    time: new Date().toLocaleString('zh-CN'),
                    roundId: currentRound ? currentRound.id : null
                };

                this.winners.push(winnerRecord);
                Storage.saveWinners(this.winners);
            }
        });

        // 播放烟花效果
        this.createFireworks();

        // 更新显示
        updateStats();
        updateRoundInfo();
        this.renderWinners();
        PrizeManager.renderList();

        // 检查当前轮次是否完成（已抽满 drawCount 人）
        if (currentRound) {
            const currentRoundWinnersCount = this.winners.filter(w => w.roundId === currentRound.id).length;
            if (currentRoundWinnersCount >= currentRound.drawCount) {
                // 标记当前轮次为已完成
                currentRound.completed = true;
                const rounds = RoundManager.getAll();
                const roundIndex = rounds.findIndex(r => r.id === currentRound.id);
                if (roundIndex >= 0) {
                    rounds[roundIndex] = currentRound;
                    RoundManager.saveAll(rounds);
                }

                // 不自动切换，等待用户点击"下一轮"
                this.roundCompleted = true;
                RoundManager.renderTabs();
                updateRoundInfo();
            }
        }

        this.updateButton();
    },

    // 切换抽奖状态
    toggle: function() {
        if (this.isRolling) {
            this.stop();
        } else if (this.roundCompleted) {
            // 当前轮次已抽完，点击后切换到下一轮
            this.goToNextRound();
        } else {
            this.start();
        }
    },

    // 切换到下一轮
    goToNextRound: function() {
        const currentRound = RoundManager.getCurrent();
        if (!currentRound) return;

        // 按 order 找到下一个轮次
        const sortedRounds = [...RoundManager.getAll()].sort((a, b) => a.order - b.order);
        const currentOrderIdx = sortedRounds.findIndex(r => r.id === currentRound.id);

        if (currentOrderIdx >= 0 && currentOrderIdx < sortedRounds.length - 1) {
            const nextRound = sortedRounds[currentOrderIdx + 1];
            const nextIdx = RoundManager.getAll().findIndex(r => r.id === nextRound.id);
            RoundManager.setCurrent(nextIdx);
            RoundManager.renderTabs();
            updateRoundInfo();

            // 重置状态
            this.roundCompleted = false;
            this.updateButton();

            // 重置名字轮播区域为等待状态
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

            // 不再弹窗提醒，由轮次名称和按钮状态变化体现切换
        } else {
            showToast('所有轮次已结束！', '提示');
        }
    },

    // 更新按钮状态
    updateButton: function() {
        const btn = document.getElementById('btn-lottery');
        if (this.isRolling) {
            btn.innerHTML = '<i class="fa-solid fa-stop"></i> 停止抽奖';
            btn.className = 'btn-lottery btn-stop';
        } else if (this.roundCompleted) {
            // 当前轮次已抽完，显示"下一轮"
            btn.innerHTML = '<i class="fa-solid fa-forward"></i> 下一轮';
            btn.className = 'btn-lottery btn-next-round';
        } else {
            btn.innerHTML = '<i class="fa-solid fa-play"></i> 开始抽奖';
            btn.className = 'btn-lottery btn-start';
        }
    },

    // 显示员工信息（单个）
    displayEmployee: function(emp) {
        const display = document.getElementById('lottery-display');
        display.classList.remove('waiting');
        display.innerHTML = `
            <div class="employee-display">
                <div class="employee-avatar">${this.getAvatar(emp, 100)}</div>
                <div class="employee-name">${emp.name}</div>
            </div>
        `;
    },

    // 显示多个员工信息
    displayEmployees: function(emps) {
        const display = document.getElementById('lottery-display');
        display.classList.remove('waiting');

        const isCondensed = emps.length > 10;
        if (isCondensed) {
            display.classList.add('condensed');
        } else {
            display.classList.remove('condensed');
        }

        const avatarSize = isCondensed ? 60 : 100;
        let html = '<div class="employees-display">';

        emps.forEach(emp => {
            html += `
                <div class="employee-display">
                    <div class="employee-avatar">${this.getAvatar(emp, avatarSize)}</div>
                    <div class="employee-name">${emp.name}</div>
                </div>
            `;
        });

        html += '</div>';
        display.innerHTML = html;
    },

    // 生成默认头像 HTML（姓名首字母 + 彩色圆形背景）
    getDefaultAvatarHtml: function(name, size) {
        size = size || 80;
        const colors = [
            '#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3',
            '#54a0ff', '#5f27cd', '#01a3a4', '#f368e0',
            '#ff9f43', '#10ac84', '#ee5a24', '#0984e3'
        ];
        const initial = (name && name.trim()) ? name.trim().charAt(0).toUpperCase() : '?';
        const colorIndex = (name && name.charCodeAt(0)) ? (name.charCodeAt(0) % colors.length) : 0;
        const bgColor = colors[colorIndex];
        return '<div style="width:' + size + 'px;height:' + size + 'px;border-radius:50%;background:' + bgColor + ';display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:' + Math.round(size * 0.45) + 'px;font-weight:700;user-select:none;vertical-align:middle;">' + initial + '</div>';
    },

    // 获取头像（优先真实头像，否则用默认头像）
    getAvatar: function(emp, size) {
        size = size || 80;
        if (emp && emp.avatar) {
            return '<img src="' + emp.avatar + '" alt="' + (emp.name || '') + '" style="width:' + size + 'px;height:' + size + 'px;border-radius:50%;object-fit:cover;">';
        }
        const name = emp ? emp.name : '';
        return this.getDefaultAvatarHtml(name, size);
    },

    // 创建烟花效果
    createFireworks: function() {
        const display = document.getElementById('lottery-display');

        for (let i = 0; i < 30; i++) {
            setTimeout(() => {
                const firework = document.createElement('div');
                firework.className = 'firework';
                firework.style.background = this.getRandomColor();
                firework.style.left = '50%';
                firework.style.top = '50%';
                firework.style.setProperty('--x', `${Math.random() * 200 - 100}px`);
                firework.style.setProperty('--y', `${Math.random() * 200 - 100}px`);
                display.appendChild(firework);

                setTimeout(() => firework.remove(), 1000);
            }, i * 30);
        }
    },

    // 获取随机颜色
    getRandomColor: function() {
        const colors = ['#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff', '#5f27cd'];
        return colors[Math.floor(Math.random() * colors.length)];
    },

    // 获取中奖记录的员工和奖品信息（兼容新旧格式）
    getWinnerInfo: function(w) {
        // 查员工
        let emp = null;
        if (w.employeeId !== undefined) {
            // 新格式：按 ID 查
            const employees = EmployeeManager.getAll();
            emp = employees.find(e => e.id === w.employeeId) || { name: '未知', phone: '', department: '', position: '' };
        } else if (w.employee && w.employee.id) {
            // 旧格式：employee 是对象
            emp = w.employee;
        } else {
            emp = { name: '未知', phone: '', department: '', position: '' };
        }

        // 查奖品
        let prize = null;
        if (w.prizeId !== undefined) {
            const prizes = PrizeManager.getAll();
            prize = prizes.find(p => p.id === w.prizeId) || null;
        } else if (w.prize && w.prize.id) {
            prize = w.prize;
        }

        return { emp, prize };
    },

    // 渲染中奖记录
    renderWinners: function() {
        const winnersList = document.getElementById('winners-list');
        if (!winnersList) return;

        if (this.winners.length === 0) {
            winnersList.innerHTML = '<p style="text-align: center; color: #718096; padding: 40px;">暂无中奖记录</p>';
            return;
        }

        let html = '<table class="winners-table">';
        html += '<thead><tr>';
        html += '<th style="text-align:center;">头像</th>';
        html += '<th>中奖人</th>';
        html += '<th>手机号</th>';
        html += '<th>部门</th>';
        html += '<th>中奖奖品</th>';
        html += '<th>奖品价值</th>';
        html += '<th>中奖时间</th>';
        html += '</tr></thead>';
        html += '<tbody>';

        // 倒序显示（最新中奖的在最前面）
        this.winners.slice().reverse().forEach(w => {
            const { emp, prize } = this.getWinnerInfo(w);
            const avatarSize = 40;
            const avatarHtml = emp ? this.getAvatar(emp, avatarSize) : this.getDefaultAvatarHtml('?', avatarSize);
            html += '<tr>';
            html += '<td style="text-align:center;">' + avatarHtml + '</td>';
            html += '<td><span class="winner-name-inline">' + (emp ? emp.name : '未知') + '</span></td>';
            html += '<td>' + (emp && emp.phone ? emp.phone : '<span style="color:#a0aec0;">未填写</span>') + '</td>';
            html += '<td>' + (emp ? emp.department + (emp.position ? ' - ' + emp.position : '') : '') + '</td>';
            html += '<td><strong>' + (prize ? prize.name : '<span style="color:#a0aec0;">未设置</span>') + '</strong></td>';
            html += '<td>' + (prize && prize.value ? prize.value : '<span style="color:#a0aec0;">未设置</span>') + '</td>';
            html += '<td style="color:#718096; font-size:13px;">' + w.time + '</td>';
            html += '</tr>';
        });

        html += '</tbody></table>';
        winnersList.innerHTML = html;
    }
};

// 全局函数：切换抽奖
function toggleLottery() {
    LotteryManager.toggle();
}

// 全局函数：导出中奖名单
function exportWinners() {
    if (LotteryManager.winners.length === 0) {
        showToast('暂无中奖记录！', '提示');
        return;
    }

    // 转换为CSV格式
    let csv = '中奖人姓名,手机号,部门,职位,中奖奖品,奖品价值,中奖时间\n';
    LotteryManager.winners.forEach(w => {
        const { emp, prize } = LotteryManager.getWinnerInfo(w);
        csv += `${emp.name},${emp.phone || ''},${emp.department},${emp.position || ''},${prize ? prize.name : ''},${prize && prize.value ? prize.value : ''},${w.time}\n`;
    });

    // 下载文件
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `中奖名单_${new Date().getTime()}.csv`;
    link.click();

    showNotify('中奖名单导出成功！');
}
