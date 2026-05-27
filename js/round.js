// ========== 轮次管理模块 ==========

const RoundManager = {
    // 获取所有轮次
    getAll: function() {
        return Storage.loadRounds();
    },

    // 保存所有轮次
    saveAll: function(rounds) {
        // 排序副本，不修改原数组
        const sorted = [...rounds].sort((a, b) => a.order - b.order);
        Storage.saveRounds(sorted);
    },

    // 添加或更新轮次
    save: function(round, editIndex = -1) {
        const rounds = this.getAll();
        
        if (editIndex >= 0) {
            // 编辑模式 - 通过id查找，避免索引错位
            const editId = rounds[editIndex]?.id;
            const idx = rounds.findIndex(r => r.id === editId);
            if (idx >= 0) {
                round.id = rounds[idx].id;
                round.prizeIds = rounds[idx].prizeIds || [];
                round.completed = rounds[idx].completed || false;
                rounds[idx] = round;
            }
        } else {
            // 添加模式
            round.id = this.generateId();
            round.prizeIds = [];
            round.completed = false;
            rounds.push(round);
        }
        
        this.saveAll(rounds);
        return round;
    },

    // 删除轮次
    delete: function(id) {
        let rounds = this.getAll();
        rounds = rounds.filter(r => r.id !== id);
        this.saveAll(rounds);
    },

    // 生成新ID
    generateId: function() {
        const rounds = this.getAll();
        return rounds.length > 0 ? Math.max(...rounds.map(r => r.id)) + 1 : 1;
    },

    // 获取当前轮次
    getCurrent: function() {
        const rounds = this.getAll();
        const currentIndex = Storage.loadCurrentRoundIndex();
        return rounds[currentIndex] || null;
    },

    // 设置当前轮次
    setCurrent: function(index) {
        Storage.saveCurrentRoundIndex(index);
    },

    // 获取当前轮次索引
    getCurrentIndex: function() {
        return Storage.loadCurrentRoundIndex();
    },

    // 根据ID获取轮次
    getById: function(id) {
        return this.getAll().find(r => r.id === id);
    },

    // 渲染轮次标签（抽奖大厅）
    renderTabs: function() {
        const tabsContainer = document.getElementById('rounds-tabs');
        if (!tabsContainer) return; // 如果不在抽奖大厅页面，直接返回
        
        const rounds = this.getAll();
        const currentIndex = this.getCurrentIndex();
        
        tabsContainer.innerHTML = '';

        rounds.forEach((round, index) => {
            const tab = document.createElement('button');
            tab.className = 'round-tab';
            if (index === currentIndex) {
                tab.classList.add('active');
            }
            if (round.completed) {
                tab.classList.add('completed');
            }
            tab.textContent = round.name;
            tab.onclick = () => this.switchRound(index);
            tabsContainer.appendChild(tab);
        });

        // 渲染轮次管理页面
        this.renderManagement();
    },

    // 渲染轮次管理页面
    renderManagement: function() {
        const container = document.getElementById('rounds-container');
        if (!container) return;
        
        const rounds = this.getAll();
        const currentIndex = this.getCurrentIndex();

        if (rounds.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: #718096; padding: 40px;">暂无轮次，请点击右上角"添加轮次"按钮</p>';
            return;
        }

        let html = '<table class="rounds-table">';
        html += '<thead><tr>';
        html += '<th>轮次名称</th>';
        html += '<th>顺序</th>';
        html += '<th>抽取人数</th>';
        html += '<th>关联奖品</th>';
        html += '<th>操作</th>';
        html += '</tr></thead>';
        html += '<tbody>';

        rounds.forEach((round, index) => {
            // 获取该轮次的奖品
            const roundPrizes = PrizeManager.getByRoundId(round.id);

            // 关联奖品
            let prizesHTML = '';
            if (roundPrizes.length > 0) {
                prizesHTML = roundPrizes.map(prize => {
                    const icon = prize.imageData 
                        ? '<img src="' + prize.imageData + '" class="prize-thumb">' 
                        : '<i class="fa-solid fa-gift"></i>';
                    return '<span class="prize-tag">' + icon + ' ' + prize.name + ' <span class="remove-prize" onclick="removePrizeFromRound(' + round.id + ', ' + prize.id + ')"><i class="fa-solid fa-xmark"></i></span></span>';
                }).join(' ');
            } else {
                prizesHTML = '<span style="color: #a0aec0;">暂无</span>';
            }

            html += '<tr>';
            html += '<td><strong>' + round.name + '</strong></td>';
            html += '<td>' + round.order + '</td>';
            html += '<td><span style="color:#c41e3a;font-weight:600;">' + (round.drawCount || '-') + ' 人</span></td>';
            html += '<td><div class="prize-tags">' + prizesHTML + '</div></td>';
            html += '<td class="round-table-actions">';
            html += '<button class="btn btn-primary btn-small" onclick="editRound(' + index + ')"><i class="fa-solid fa-pen"></i> 编辑</button> ';
            html += '<button class="btn btn-danger btn-small" onclick="deleteRound(' + index + ')"><i class="fa-solid fa-trash"></i> 删除</button>';
            html += '</td>';
            html += '</tr>';
        });

        html += '</tbody></table>';
        container.innerHTML = html;

        // 更新奖品选择
        PrizeManager.updateRoundPrizeSelects();
    },

    // 渲染奖品复选框
    renderPrizeCheckboxes: function(round) {
        const prizes = PrizeManager.getAll();
        const availablePrizes = prizes.filter(p => p.roundId === round.id || !p.roundId);
        
        if (availablePrizes.length === 0) {
            return '<p style="color: #a0aec0; font-size: 12px;">暂无可关联的奖品</p>';
        }

        return availablePrizes.map(p => `
            <div style="margin: 5px 0;">
                <label>
                    <input type="checkbox" value="${p.id}" 
                           ${round.prizeIds && round.prizeIds.includes(p.id) ? 'checked' : ''}
                           onchange="togglePrizeInRound(${round.id}, ${p.id}, this.checked)">
                    ${p.imageData ? '<img src="' + p.imageData + '" style="width: 20px; height: 20px; border-radius: 4px;">' : '<i class="fa-solid fa-gift"></i>'} ${p.name}
                </label>
            </div>
        `).join('');
    },

    // 切换轮次
    switchRound: function(index) {
        this.setCurrent(index);
        this.renderManagement();
        updateStats();
        updateRoundInfo();
    },


    // 清空表单
    clearForm: function() {
        document.getElementById('round-name').value = '';
        document.getElementById('round-order').value = '1';
        document.getElementById('round-draw-count').value = '1';
        document.getElementById('round-edit-index').value = '-1';
        document.getElementById('round-modal-title').innerHTML = '<i class="fa-solid fa-list-check"></i> 添加抽奖轮次';
    },

    // 填充表单（编辑模式）
    fillForm: function(index) {
        const rounds = this.getAll();
        const round = rounds[index];

        document.getElementById('round-name').value = round.name;
        document.getElementById('round-order').value = round.order || 1;
        document.getElementById('round-draw-count').value = round.drawCount || 1;
        document.getElementById('round-edit-index').value = index;
        document.getElementById('round-modal-title').innerHTML = '<i class="fa-solid fa-pen"></i> 编辑抽奖轮次';
    }
};

// 全局函数：切换奖品在轮次中的关联
function togglePrizeInRound(roundId, prizeId, checked) {
    const rounds = RoundManager.getAll();
    const round = rounds.find(r => r.id === roundId);
    
    if (!round) return;
    
    if (!round.prizeIds) {
        round.prizeIds = [];
    }
    
    if (checked) {
        if (!round.prizeIds.includes(prizeId)) {
            round.prizeIds.push(prizeId);
        }
        // 同时更新奖品的roundId
        const prizes = PrizeManager.getAll();
        const prize = prizes.find(p => p.id === prizeId);
        if (prize) {
            prize.roundId = roundId;
            PrizeManager.saveAll(prizes);
        }
    } else {
        round.prizeIds = round.prizeIds.filter(id => id !== prizeId);
        // 清除奖品的roundId
        const prizes = PrizeManager.getAll();
        const prize = prizes.find(p => p.id === prizeId);
        if (prize) {
            prize.roundId = null;
            PrizeManager.saveAll(prizes);
        }
    }
    
    RoundManager.saveAll(rounds);
    RoundManager.renderManagement();
}

// 全局函数：添加奖品到轮次
function addPrizesToRound(roundId) {
    const checkboxes = document.querySelectorAll(`#round-prizes-select-${roundId} input[type="checkbox"]:checked`);
    const prizeIds = Array.from(checkboxes).map(cb => parseInt(cb.value));
    
    const rounds = RoundManager.getAll();
    const round = rounds.find(r => r.id === roundId);
    
    if (round) {
        round.prizeIds = prizeIds;
        RoundManager.saveAll(rounds);
        
        // 更新奖品的roundId
        const prizes = PrizeManager.getAll();
        prizes.forEach(p => {
            if (prizeIds.includes(p.id)) {
                p.roundId = roundId;
            }
        });
        PrizeManager.saveAll(prizes);
        
        RoundManager.renderManagement();
        showToast('奖品关联成功！');
    }
}

// 全局函数：从轮次移除奖品
function removePrizeFromRound(roundId, prizeId) {
    showConfirm('确定要取消关联该奖品吗？', () => {
        const rounds = RoundManager.getAll();
        const round = rounds.find(r => r.id === roundId);
        
        if (round && round.prizeIds) {
            round.prizeIds = round.prizeIds.filter(id => id !== prizeId);
            RoundManager.saveAll(rounds);
            
            // 清除奖品的roundId
            const prizes = PrizeManager.getAll();
            const prize = prizes.find(p => p.id === prizeId);
            if (prize) {
                prize.roundId = null;
                PrizeManager.saveAll(prizes);
            }
            
            RoundManager.renderManagement();
            showToast('已取消关联！');
        }
    });
}

// 全局函数：编辑轮次
function editRound(index) {
    RoundManager.fillForm(index);
    showModal('add-round-modal');
}

// 全局函数：删除轮次
function deleteRound(index) {
    showConfirm('确定要删除该轮次吗？\n关联的奖品将取消关联。', () => {
        const rounds = RoundManager.getAll();
        const roundId = rounds[index].id;
        
        // 取消关联的奖品
        const prizes = PrizeManager.getAll();
        prizes.forEach(p => {
            if (p.roundId === roundId) {
                p.roundId = null;
            }
        });
        PrizeManager.saveAll(prizes);
        
        RoundManager.delete(rounds[index].id);
        RoundManager.renderManagement();
        updateStats();
        showToast('轮次删除成功！');
    });
}

// 全局函数：切换到指定轮次
function switchToRound(index) {
    RoundManager.switchRound(index);
    showPage('lottery');
}

// 全局函数：保存轮次
function saveRound() {
    const name = document.getElementById('round-name').value;
    const order = parseInt(document.getElementById('round-order').value) || 1;
    const drawCount = parseInt(document.getElementById('round-draw-count').value) || 1;
    const editIndex = parseInt(document.getElementById('round-edit-index').value);

    if (!name) {
        showToast('请输入轮次名称！', '提示');
        return;
    }

    if (drawCount < 1) {
        showToast('抽取人数必须大于 0！', '提示');
        return;
    }

    if (drawCount > 30) {
        showToast('抽取人数不能超过 30 人！', '提示');
        return;
    }

    const round = {
        name: name,
        order: order,
        drawCount: drawCount
    };

    RoundManager.save(round, editIndex >= 0 ? editIndex : -1);
    RoundManager.renderManagement();
    RoundManager.clearForm();
    closeModal('add-round-modal');
    updateStats();
    showToast('轮次保存成功！');
}
