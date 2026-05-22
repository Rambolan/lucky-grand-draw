// ========== 奖品管理模块 ==========

const PrizeManager = {
    // 获取所有奖品
    getAll: function() {
        return Storage.loadPrizes();
    },

    // 保存所有奖品
    saveAll: function(prizes) {
        Storage.savePrizes(prizes);
    },

    // 添加或更新奖品
    save: function(prize, editIndex = -1) {
        const prizes = this.getAll();
        
        if (editIndex >= 0) {
            // 编辑模式 - 通过id查找，避免索引错位
            const editId = prizes[editIndex]?.id;
            const idx = prizes.findIndex(p => p.id === editId);
            if (idx >= 0) {
                prize.id = editId;
                prizes[idx] = prize;
            }
        } else {
            // 添加模式
            prize.id = this.generateId();
            prizes.push(prize);
        }
        
        this.saveAll(prizes);
        return prize;
    },

    // 删除奖品
    delete: function(id) {
        let prizes = this.getAll();
        prizes = prizes.filter(p => p.id !== id);
        this.saveAll(prizes);
    },

    // 生成新ID
    generateId: function() {
        const prizes = this.getAll();
        return prizes.length > 0 ? Math.max(...prizes.map(p => p.id)) + 1 : 1;
    },

    // 根据轮次ID获取奖品
    getByRoundId: function(roundId) {
        return this.getAll().filter(p => p.roundId === roundId);
    },

    // 渲染奖品列表
    renderList: function() {
        const prizeList = document.getElementById('prize-list');
        const prizes = this.getAll();
        const rounds = Storage.loadRounds();
        
        if (prizes.length === 0) {
            prizeList.innerHTML = '<p style="text-align: center; color: #718096; padding: 40px;">暂无奖品，请点击右上角"添加奖品"按钮</p>';
            return;
        }

        let html = '<table class="prizes-table">';
        html += '<thead><tr>';
        html += '<th>图片</th>';
        html += '<th>奖品名称</th>';
        html += '<th>价值</th>';
        html += '<th>所属轮次</th>';
        html += '<th>操作</th>';
        html += '</tr></thead>';
        html += '<tbody>';

        prizes.forEach((prize, index) => {
            const round = rounds.find(r => r.id === prize.roundId);

            // 图片
            const imageHtml = prize.imageData 
                ? '<img src="' + prize.imageData + '" class="prize-thumb">' 
                : '<span class="prize-icon-inline"><i class="fa-solid fa-gift"></i></span>';

            // 所属轮次
            const roundHtml = round 
                ? '<span style="color: #667eea;">' + round.name + '</span>' 
                : '<span style="color: #a0aec0;">未关联</span>';

            html += '<tr>';
            html += '<td>' + imageHtml + '</td>';
            html += '<td><strong>' + prize.name + '</strong></td>';
            html += '<td>' + (prize.value || '<span style="color:#a0aec0;">未设置</span>') + '</td>';
            html += '<td>' + roundHtml + '</td>';
            html += '<td class="prize-table-actions">';
            html += '<button class="btn btn-primary btn-small" onclick="editPrize(' + index + ')"><i class="fa-solid fa-pen"></i> 编辑</button> ';
            html += '<button class="btn btn-danger btn-small" onclick="deletePrize(' + prize.id + ')"><i class="fa-solid fa-trash"></i> 删除</button>';
            html += '</td>';
            html += '</tr>';
        });

        html += '</tbody></table>';
        prizeList.innerHTML = html;

        // 更新轮次管理页面的下拉框
        this.updateRoundPrizeSelects();
    },

    // 更新轮次管理页面的奖品选择下拉框
    updateRoundPrizeSelects: function() {
        const rounds = Storage.loadRounds();
        rounds.forEach(round => {
            const container = document.getElementById(`round-prizes-select-${round.id}`);
            if (!container) return;
            
            const prizes = this.getAll();
            const availablePrizes = prizes.filter(p => p.roundId !== round.id);
            
            container.innerHTML = availablePrizes.length > 0 ? 
                availablePrizes.map(p => `
                    <div style="margin: 5px 0;">
                        <label>
                            <input type="checkbox" value="${p.id}" 
                                   ${round.prizeIds && round.prizeIds.includes(p.id) ? 'checked' : ''}>
                            ${p.imageData ? '<img src="' + p.imageData + '" style="width: 20px; height: 20px; border-radius: 4px;">' : '<i class="fa-solid fa-gift"></i>'} ${p.name}
                        </label>
                    </div>
                `).join('') : 
                '<p style="color: #a0aec0; font-size: 12px;">暂无可关联的奖品</p>';
        });
    },

    // 清空表单
    clearForm: function() {
        document.getElementById('prize-name').value = '';
        document.getElementById('prize-image-file').value = '';
        document.getElementById('prize-image-data').value = '';
        document.getElementById('prize-image-preview').innerHTML = '';
        document.getElementById('prize-round').value = '';
        document.getElementById('prize-value').value = '';
        document.getElementById('prize-edit-index').value = '-1';
        document.getElementById('prize-modal-title').innerHTML = '<i class="fa-solid fa-gift"></i> 添加奖品';
    },

    // 填充表单（编辑模式）
    fillForm: function(index) {
        const prizes = this.getAll();
        const prize = prizes[index];

        document.getElementById('prize-name').value = prize.name;
        document.getElementById('prize-round').value = prize.roundId || '';
        document.getElementById('prize-value').value = prize.value || '';
        document.getElementById('prize-edit-index').value = index;
        document.getElementById('prize-modal-title').innerHTML = '<i class="fa-solid fa-pen"></i> 编辑奖品';
        
        // 显示图片预览
        if (prize.imageData) {
            document.getElementById('prize-image-data').value = prize.imageData;
            document.getElementById('prize-image-preview').innerHTML = 
                `<img src="${prize.imageData}" alt="预览">`;
        } else {
            document.getElementById('prize-image-preview').innerHTML = 
                `<div style="font-size: 64px; text-align: center;"><i class="fa-solid fa-gift" style="color: var(--el-text-secondary);"></i></div>`;
        }
    }
};

// 全局函数：处理图片上传
function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    // 验证文件类型
    if (!file.type.startsWith('image/')) {
        showToast('请选择图片文件！', '提示');
        return;
    }
    
    // 验证文件大小（限制2MB）
    if (file.size > 2 * 1024 * 1024) {
        showToast('图片大小不能超过2MB！', '提示');
        return;
    }
    
    const reader = new FileReader();
    reader.onload = function(e) {
        const base64Image = e.target.result;
        document.getElementById('prize-image-data').value = base64Image;
        document.getElementById('prize-image-preview').innerHTML = 
            `<img src="${base64Image}" alt="预览">`;
    };
    reader.readAsDataURL(file);
}

// 全局函数：保存奖品
function savePrize() {
    const name = document.getElementById('prize-name').value;
    const imageData = document.getElementById('prize-image-data').value;
    const roundId = parseInt(document.getElementById('prize-round').value) || null;
    const value = document.getElementById('prize-value').value;
    const editIndex = parseInt(document.getElementById('prize-edit-index').value);

    if (!name) {
        showToast('请填写必填字段（奖品名称）！', '提示');
        return;
    }

    const prize = {
        name: name,
        imageData: imageData || null,
        image: imageData ? null : null,
        roundId: roundId,
        value: value
    };

    PrizeManager.save(prize, editIndex >= 0 ? editIndex : -1);
    PrizeManager.renderList();
    PrizeManager.clearForm();
    updatePrizeRoundOptions();
    closeModal('add-prize-modal');
    updateStats();
    showToast('奖品保存成功！');
}

// 全局函数：编辑奖品
function editPrize(index) {
    PrizeManager.fillForm(index);
    showModal('add-prize-modal');
}

// 全局函数：删除奖品
function deletePrize(id) {
    showConfirm('确定要删除该奖品吗？', () => {
        PrizeManager.delete(id);
        PrizeManager.renderList();
        updatePrizeRoundOptions();
        updateStats();
        showToast('奖品删除成功！');
    });
}

// 全局函数：更新奖品管理页面的轮次下拉框
function updatePrizeRoundOptions() {
    const select = document.getElementById('prize-round');
    const rounds = Storage.loadRounds();
    
    select.innerHTML = '<option value="">请选择轮次（选填）</option>';
    rounds.forEach(round => {
        const option = document.createElement('option');
        option.value = round.id;
        option.textContent = round.name;
        select.appendChild(option);
    });
}
