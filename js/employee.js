// ========== 人员管理模块 ==========

// 头像背景色和姓名首字母辅助函数
function getAvatarBgColor(name) {
    const colors = [
        '#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3',
        '#54a0ff', '#5f27cd', '#01a3a4', '#f368e0',
        '#ff9f43', '#10ac84', '#ee5a24', '#0984e3'
    ];
    const code = (name && name.charCodeAt(0)) ? name.charCodeAt(0) : 0;
    return colors[code % colors.length];
}

function getInitial(name) {
    return (name && name.trim()) ? name.trim().charAt(0).toUpperCase() : '?';
}

const EmployeeManager = {
    // 获取所有员工
    getAll: function() {
        return Storage.loadEmployees();
    },

    // 保存所有员工
    saveAll: function(employees) {
        Storage.saveEmployees(employees);
    },

    // 添加或更新员工
    save: function(employee, editIndex = -1) {
        const employees = this.getAll();

        if (editIndex >= 0) {
            // 编辑模式 - 通过id查找，避免索引错位
            const editId = employees[editIndex]?.id;
            const idx = employees.findIndex(e => e.id === editId);
            if (idx >= 0) {
                employee.id = editId;
                employees[idx] = employee;
            }
        } else {
            // 添加模式
            employee.id = this.generateId();
            employees.push(employee);
        }

        this.saveAll(employees);
        return employee;
    },

    // 删除员工
    delete: function(id) {
        let employees = this.getAll();
        employees = employees.filter(emp => emp.id !== id);
        this.saveAll(employees);
    },

    // 生成新ID
    generateId: function() {
        const employees = this.getAll();
        return employees.length > 0 ? Math.max(...employees.map(e => e.id)) + 1 : 1;
    },

    // 获取可参与抽奖的员工
    getAvailable: function(round) {
        let employees = this.getAll().filter(emp => emp.status === '参与');

        if (round && round.participants === 'previous-winners') {
            // 包含已中奖员工
            return employees;
        } else {
            // 排除已中奖员工
            const winners = Storage.loadWinners();
            const wonIds = new Set(winners.map(w => w.employee.id));
            return employees.filter(emp => !wonIds.has(emp.id));
        }
    },

    // 标记为已中奖
    markAsWon: function(employeeId) {
        const employees = this.getAll();
        const employee = employees.find(e => e.id === employeeId);
        if (employee) {
            employee.won = true;
            this.saveAll(employees);
        }
    },

    // 渲染员工表格
    renderTable: function() {
        const tbody = document.getElementById('employees-tbody');
        const employees = this.getAll();
        
        tbody.innerHTML = '';
        
        employees.forEach((emp, index) => {
            const tr = document.createElement('tr');
            // 头像列（单独一列，点击可上传）
            const avatarHtml = '<img src="' + (emp.avatar || '') + '" alt="' + emp.name + '" style="width:48px;height:48px;border-radius:50%;object-fit:cover;' + (emp.avatar ? '' : 'display:none;') + '">' +
                              '<div class="avatar-default-in-table" style="width:48px;height:48px;border-radius:50%;background:' + getAvatarBgColor(emp.name) + ';display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:20px;font-weight:700;vertical-align:middle;' + (emp.avatar ? 'display:none;' : '') + '">' + getInitial(emp.name) + '</div>';
            tr.innerHTML = `
                <td style="text-align:center;"><input type="checkbox" class="emp-checkbox" data-id="${emp.id}"></td>
                <td style="text-align:center;cursor:pointer;" onclick="editEmployeeAvatar(${index})">
                    <div class="avatar-cell" style="position:relative;display:inline-block;">
                        ${avatarHtml}
                        <div class="avatar-overlay" style="position:absolute;top:0;left:0;width:48px;height:48px;border-radius:50%;background:rgba(0,0,0,0.35);display:none;align-items:center;justify-content:center;color:#fff;font-size:14px;">
                            <i class="fa-solid fa-camera"></i>
                        </div>
                    </div>
                </td>
                <td>${emp.name}</td>
                <td>${emp.phone || '-'}</td>
                <td>${emp.department}</td>
                <td>${emp.position || '-'}</td>
                <td>
                    <span style="color: ${emp.status === '参与' ? '#67C23A' : '#A0AEC0'}">
                        <i class="fa-solid ${emp.status === '参与' ? 'fa-check-circle' : 'fa-times-circle'}"></i> ${emp.status}
                    </span>
                    ${emp.won ? '<br><span style="color: #409EFF; font-size: 12px;"><i class="fa-solid fa-trophy"></i> 已中奖</span>' : ''}
                </td>
                <td>
                    <button class="btn btn-primary btn-small" onclick="editEmployee(${index})"><i class="fa-solid fa-pen"></i> 编辑</button>
                    <button class="btn btn-danger btn-small" onclick="deleteEmployee(${emp.id})"><i class="fa-solid fa-trash"></i> 删除</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
        
        // 更新批量删除按钮状态
        if (typeof updateBatchDeleteButton === 'function') {
            updateBatchDeleteButton();
        }
    },

    // 清空表单
    clearForm: function() {
        document.getElementById('emp-name').value = '';
        document.getElementById('emp-phone').value = '';
        document.getElementById('emp-department').value = '';
        document.getElementById('emp-position').value = '';
        document.getElementById('emp-status').value = '参与';
        document.getElementById('emp-edit-index').value = '-1';
        document.getElementById('employee-modal-title').innerHTML = '<i class="fa-solid fa-plus"></i> 添加人员';
        // 重置头像预览
        resetEmpAvatarPreview();
    },

    // 填充表单（编辑模式）
    fillForm: function(index) {
        const employees = this.getAll();
        const emp = employees[index];

        document.getElementById('emp-name').value = emp.name;
        document.getElementById('emp-phone').value = emp.phone || '';
        document.getElementById('emp-department').value = emp.department;
        document.getElementById('emp-position').value = emp.position || '';
        document.getElementById('emp-status').value = emp.status || '参与';
        document.getElementById('emp-edit-index').value = index;
        document.getElementById('employee-modal-title').innerHTML = '<i class="fa-solid fa-pen"></i> 编辑人员';

        // 回显头像
        const preview = document.getElementById('emp-avatar-preview');
        const clearBtn = document.getElementById('btn-clear-avatar');
        if (emp.avatar && preview) {
            preview.innerHTML = `<img src="${emp.avatar}">`;
            preview.classList.add('has-image');
            if (clearBtn) clearBtn.style.display = 'inline-flex';
        } else {
            resetEmpAvatarPreview();
        }
    }
};

// 全局函数：保存员工
function saveEmployee() {
    const name = document.getElementById('emp-name').value;
    const phone = document.getElementById('emp-phone').value;
    const department = document.getElementById('emp-department').value;
    const position = document.getElementById('emp-position').value;
    const status = document.getElementById('emp-status').value;
    const editIndex = parseInt(document.getElementById('emp-edit-index').value);

    if (!name || !department) {
        showToast('请填写必填字段（姓名、部门）！', '提示');
        return;
    }

    // 验证手机号格式（简单验证）
    if (phone && !/^1[3-9]\d{9}$/.test(phone)) {
        showToast('请输入正确的手机号格式！', '提示');
        return;
    }

    const employee = {
        name: name,
        phone: phone,
        department: department,
        position: position,
        status: status,
        won: false
    };

    // 头像数据：优先使用新上传的，其次保留原有
    if (window.__tempEmpAvatar) {
        employee.avatar = window.__tempEmpAvatar;
    } else if (editIndex >= 0) {
        const employees = EmployeeManager.getAll();
        if (employees[editIndex] && employees[editIndex].avatar) {
            employee.avatar = employees[editIndex].avatar;
        }
    }

    // 如果是编辑模式，保留won状态
    if (editIndex >= 0) {
        const employees = EmployeeManager.getAll();
        employee.won = employees[editIndex].won || false;
        employee.id = employees[editIndex].id;
    }

    EmployeeManager.save(employee, editIndex);
    EmployeeManager.renderTable();
    EmployeeManager.clearForm();
    closeModal('add-employee-modal');
    updateStats();
    showToast('人员保存成功！');
}

// 全局函数：点击表格头像上传
function editEmployeeAvatar(index) {
    const employees = EmployeeManager.getAll();
    const emp = employees[index];
    if (!emp) return;

    // 填充表单并聚焦到头像区域
    EmployeeManager.fillForm(index);
    showModal('add-employee-modal');
    // 自动触发头像上传
    document.getElementById('emp-avatar-input').click();
}

// 全局函数：编辑员工
function editEmployee(index) {
    EmployeeManager.fillForm(index);
    showModal('add-employee-modal');
}

// 全局函数：删除员工
function deleteEmployee(id) {
    showConfirm('确定要删除该人员吗？', () => {
        EmployeeManager.delete(id);
        EmployeeManager.renderTable();
        updateStats();
        showToast('人员删除成功！');
    });
}

// 更新批量删除按钮状态
function updateBatchDeleteButton() {
    const checkboxes = document.querySelectorAll('.emp-checkbox:checked');
    const btn = document.getElementById('btn-batch-delete');
    const countSpan = document.getElementById('selected-count');
    if (!btn) return;

    if (checkboxes.length > 0) {
        btn.style.display = 'inline-flex';
        if (countSpan) countSpan.textContent = checkboxes.length;
    } else {
        btn.style.display = 'none';
    }

    // 更新全选框状态
    const allCheckboxes = document.querySelectorAll('.emp-checkbox');
    const selectAll = document.getElementById('select-all-employees');
    if (selectAll) {
        selectAll.checked = allCheckboxes.length > 0 && allCheckboxes.length === checkboxes.length;
    }
}

// 全局函数：批量删除员工
function batchDeleteEmployees() {
    const checkboxes = document.querySelectorAll('.emp-checkbox:checked');
    if (checkboxes.length === 0) return;

    showConfirm(`确定要删除选中的 ${checkboxes.length} 名员工吗？`, () => {
        const ids = Array.from(checkboxes).map(cb => parseInt(cb.dataset.id));
        let employees = EmployeeManager.getAll();
        employees = employees.filter(emp => !ids.includes(emp.id));
        EmployeeManager.saveAll(employees);

        EmployeeManager.renderTable();
        updateStats();
        showNotify('批量删除成功！');

        // 隐藏批量删除按钮
        const btn = document.getElementById('btn-batch-delete');
        if (btn) btn.style.display = 'none';
        const selectAll = document.getElementById('select-all-employees');
        if (selectAll) selectAll.checked = false;
    });
}

// 全局函数：导出员工名单
function exportEmployees() {
    const employees = EmployeeManager.getAll();
    if (employees.length === 0) {
        showToast('暂无人员数据！', '提示');
        return;
    }

    // 转换为CSV格式
    let csv = '姓名,手机号,部门,职位,抽奖状态\n';
    employees.forEach(emp => {
        csv += `${emp.name},${emp.phone || ''},${emp.department},${emp.position || ''},${emp.status}\n`;
    });

    // 下载文件
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `员工名单_${new Date().getTime()}.csv`;
    link.click();

    showToast('员工名单导出成功！');
}

// 全局函数：下载模板
function downloadTemplate() {
    const csv = '姓名,手机号,部门,职位,抽奖状态\n';
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = '员工导入模板.csv';
    link.click();

    showToast('模板下载成功！');
}

// 全局函数：处理文件上传
function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const text = e.target.result;
        const lines = text.split('\n').filter(line => line.trim());

        // 跳过表头
        for (let i = 1; i < lines.length; i++) {
            const parts = lines[i].split(',');
            if (parts.length >= 4) {
                const employee = {
                    id: EmployeeManager.generateId() + i,
                    name: parts[0].trim(),
                    phone: parts[1].trim(),
                    department: parts[2].trim(),
                    position: parts[3].trim(),
                    status: parts[4] && parts[4].trim() === '不参与' ? '不参与' : '参与',
                    won: false
                };
                EmployeeManager.save(employee);
            }
        }

        EmployeeManager.renderTable();
        updateStats();
        closeModal('import-modal');
        showToast('文件导入成功！');
    };

    reader.readAsText(file);
}

// 重置头像预览区
function resetEmpAvatarPreview() {
    const preview = document.getElementById('emp-avatar-preview');
    if (preview) {
        preview.innerHTML = '<i class="fa-solid fa-camera"></i><span>点击上传</span>';
        preview.classList.remove('has-image');
    }
    const btn = document.getElementById('btn-clear-avatar');
    if (btn) btn.style.display = 'none';
    // 清空文件输入
    const input = document.getElementById('emp-avatar-input');
    if (input) input.value = '';
    window.__tempEmpAvatar = null;
}

// 处理头像上传
function handleEmpAvatarUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showToast('请选择图片文件！', '提示');
        event.target.value = '';
        return;
    }
    if (file.size > 2 * 1024 * 1024) {
        showToast('头像图片不能超过 2MB！', '提示');
        event.target.value = '';
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            let w = img.width, h = img.height;
            const max = 200;
            if (w > h) { if (w > max) { h = Math.round(h * max / w); w = max; } }
            else { if (h > max) { w = Math.round(w * max / h); h = max; } }
            canvas.width = w;
            canvas.height = h;
            canvas.getContext('2d').drawImage(img, 0, 0, w, h);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);

            window.__tempEmpAvatar = dataUrl;

            const preview = document.getElementById('emp-avatar-preview');
            if (preview) {
                preview.innerHTML = '<img src="' + dataUrl + '">';
                preview.classList.add('has-image');
            }
            const btn = document.getElementById('btn-clear-avatar');
            if (btn) btn.style.display = 'inline-flex';
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// 清除头像
function clearEmpAvatar() {
    window.__tempEmpAvatar = null;
    resetEmpAvatarPreview();
    const input = document.getElementById('emp-avatar-input');
    if (input) input.value = '';
}
