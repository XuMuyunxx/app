const app = getApp();
const taskStore = require('../../utils/taskStore.js');

function getCache(key, fallback) {
  const g = app.globalData || {};
  if (g[key] !== undefined && g[key] !== null) return g[key];
  const v = wx.getStorageSync(key);
  if (v !== '' && v !== undefined && v !== null) {
    app.globalData = app.globalData || {};
    app.globalData[key] = v;
    return v;
  };
  return fallback;
}

Page({
  data: {
    showGroupMenu: false,
    currentGroup: '',
    currentGroupName: '',
    groups: [],

    showTaskSheet: false,
    taskName: '',
    taskDetail: '',
    ddlDate: '',
    ddlTime: '',
    isPublishing: false,

    assigneeOptions: [{ id: 'none', name: '不指派（放入待认领）' }],
    assigneeIndex: 0,

    currentTab: 0,
    todoList: [],
    doingList: [],
    doneList: [],

    sprintStage: '',
    sprintSummary: '',
    sprintPercent: 0,
    sprintDone: 0,
    sprintTotal: 0,
    sprintHasDdl: false,
    isLeader: false,

    showTaskActionSheet: false,
    actionTask: null,
    actionGroupId: null,

    // ⭐ 反馈相关
    showFeedbackSheet: false,
    feedbackReasons: [
      '缺乏资料',
      '任务分工不合理',
      'DDL 时间过紧',
      '沟通协作问题',
      '其他'
    ],
    feedbackReasonIndex: 0,
    feedbackContent: '',

    // ⭐ 组长查看反馈列表
    feedbackList: [],
    feedbackLoading: false,
  },

  buildSprint(t) {
    const todo = t.todo || [];
    const doing = t.doing || [];
    const done = t.done || [];
    const total = todo.length + doing.length + done.length;
    const doneCount = done.length;
    const remaining = todo.length + doing.length;
    const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);

    let nearest = null;
    [...doing, ...todo].forEach(task => {
      const ts = this.parseDdl(task.ddl);
      if (ts && (!nearest || ts < nearest.ts)) {
        nearest = { ts, ddl: task.ddl, title: task.title };
      }
    });

    const sprintSummary = remaining === 0 ? '全部任务已完成 🎉' : `还差 ${remaining} 项任务`;
    const sprintStage = nearest ? `最近任务 · ${nearest.title}` : '本周冲刺 · 待认领 / 进行中';

    this.setData({
      sprintStage,
      sprintSummary,
      sprintPercent: percent,
      sprintDone: doneCount,
      sprintTotal: total,
      sprintHasDdl: !!nearest
    });
  },

  async onLoad() {
    await this.loadGroups();
    await this.loadTasks();
  },

  async onShow() {
    await this.loadGroups();
    await this.loadTasks();
    if (this.data.currentGroupName) {
      wx.setNavigationBarTitle({ title: this.data.currentGroupName });
    }
  },

  async loadGroups() {
    let globalGroups = getCache('groups', []);
    if (!globalGroups || globalGroups.length === 0) {
      try {
        globalGroups = await taskStore.getUserGroups();
        app.globalData.groups = globalGroups;
      } catch (e) {
        console.error('获取小组失败', e);
        globalGroups = [];
      }
    }

    const myOpenid = app.globalData.openid || wx.getStorageSync('openid') || '';

    if (globalGroups.length > 0) {
      const mappedGroups = globalGroups.map(g => ({
        id: g._id || g.id,
        name: g.title || g.name,
        memberCount: g.members ? g.members.length : 0
      }));

      const currentId = getCache('currentGroupId', mappedGroups[0].id);
      const current = mappedGroups.find(g => g.id === currentId) || mappedGroups[0];

      const currentGroupDetail = globalGroups.find(g => (g._id || g.id) === current.id);
      const isLeader = !!(
        currentGroupDetail &&
        currentGroupDetail.createBy &&
        myOpenid &&
        currentGroupDetail.createBy === myOpenid
      );

      this.setData({
        groups: mappedGroups,
        currentGroup: current.id,
        currentGroupName: current.name,
        isLeader,
        assigneeOptions: this.buildAssigneeOptions()
      });
    } else {
      this.setData({
        groups: [],
        currentGroup: '',
        currentGroupName: '暂无小组',
        isLeader: false,
        assigneeOptions: [{ id: 'none', name: '不指派（放入待认领）' }]
      });
    }
  },

  async loadTasks() {
    const groupId = app.globalData.currentGroupId || wx.getStorageSync('currentGroupId');
    if (!groupId) {
      this.setData({ todoList: [], doingList: [], doneList: [] });
      this.buildSprint({ todo: [], doing: [], done: [] });
      return;
    }

    wx.showLoading({ title: '加载任务...' });
    let t = { todo: [], doing: [], done: [] };
    try {
      t = await taskStore.getGroupTasks(groupId);
    } catch (e) {
      console.error('加载任务失败', e);
    } finally {
      wx.hideLoading();
    }

    const myName = (app.globalData.userName || wx.getStorageSync('userName') || '我').trim();
    const now = Date.now();

    const processTasks = (list, isDone = false) => {
      return (list || []).map(task => {
        const isMine = task.owner && task.owner.name === myName;
        let ddlText = '未设置 DDL';
        let ddlClass = 'ddl-green';

        if (isDone) {
          ddlText = '已归档';
          ddlClass = 'ddl-green';
        } else if (task.ddl) {
          const ddlTs = this.parseDdl(task.ddl);
          if (ddlTs === 0) {
            ddlText = task.ddl;
          } else {
            const diffMs = ddlTs - now;
            const diffHours = diffMs / (1000 * 60 * 60);
            const diffDays = diffHours / 24;

            if (diffMs <= 0) {
              ddlText = '已逾期'; ddlClass = 'ddl-urgent';
            } else if (diffHours <= 24) {
              ddlText = diffHours >= 1 ? `仅剩 ${Math.floor(diffHours)}h` : '仅剩不足1h';
              ddlClass = 'ddl-urgent';
            } else if (diffHours <= 48) {
              ddlText = `仅剩 ${Math.ceil(diffDays)}天`; ddlClass = 'ddl-light-red';
            } else if (diffHours <= 120) {
              ddlText = `仅剩 ${Math.ceil(diffDays)}天`; ddlClass = 'ddl-yellow';
            } else {
              ddlText = `仅剩 ${Math.ceil(diffDays)}天`; ddlClass = 'ddl-green';
            }
          }
        }

        return { ...task, mine: isMine, ddlText, ddlClass };
      });
    };

    this.setData({
      todoList: processTasks(t.todo),
      doingList: processTasks(t.doing),
      doneList: processTasks(t.done, true)
    });
    this.buildSprint(t);
  },

  parseDdl(ddl) {
    if (!ddl) return 0;
    const match = ddl.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
    if (match) {
      const [_, year, month, day, hour, minute] = match;
      return new Date(year, month - 1, day, hour, minute).getTime();
    }
    const now = new Date();
    const currentYear = now.getFullYear();
    let m = ddl.match(/今天\s*(\d{1,2}):(\d{2})/);
    if (m) return new Date(currentYear, now.getMonth(), now.getDate(), +m[1], +m[2]).getTime();
    m = ddl.match(/明天\s*(\d{1,2}):(\d{2})/);
    if (m) return new Date(currentYear, now.getMonth(), now.getDate() + 1, +m[1], +m[2]).getTime();
    m = ddl.match(/(\d{1,2})-(\d{1,2})\s*(\d{1,2}):(\d{2})/);
    if (m) return new Date(currentYear, +m[1] - 1, +m[2], +m[3], +m[4]).getTime();
    return 0;
  },

  toggleGroupMenu() { this.setData({ showGroupMenu: !this.data.showGroupMenu }); },
  closeGroupMenu() { this.setData({ showGroupMenu: false }); },

  onGroupSelect(e) {
    const { id } = e.currentTarget.dataset;
    const group = this.data.groups.find(g => g.id === id);
    if (!group) return;

    app.globalData = app.globalData || {};
    app.globalData.currentGroupId = group.id;
    wx.setStorageSync('currentGroupId', group.id);

    const globalGroups = getCache('groups', []);
    const myOpenid = app.globalData.openid || wx.getStorageSync('openid') || '';
    const currentGroupDetail = globalGroups.find(g => (g._id || g.id) === group.id);
    const isLeader = !!(
      currentGroupDetail &&
      currentGroupDetail.createBy &&
      myOpenid &&
      currentGroupDetail.createBy === myOpenid
    );

    this.setData({
      currentGroup: group.id,
      currentGroupName: group.name,
      showGroupMenu: false,
      assigneeOptions: this.buildAssigneeOptions(),
      assigneeIndex: 0,
      isLeader
    });
    wx.showToast({ title: `已切换到${group.name}`, icon: 'none' });
    this.loadTasks();
  },

  onSwiperChange(e) { this.setData({ currentTab: e.detail.current }); },
  onTabTap(e) { this.setData({ currentTab: Number(e.currentTarget.dataset.index) }); },

  openTaskSheet() {
    const assigneeOptions = this.buildAssigneeOptions();
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');

    this.setData({
      showTaskSheet: true,
      taskName: '',
      taskDetail: '',
      ddlDate: `${year}-${month}-${day}`,
      ddlTime: `${hours}:${minutes}`,
      assigneeIndex: 0,
      assigneeOptions
    });
  },

  closeTaskSheet() { this.setData({ showTaskSheet: false }); },
  onTaskNameInput(e) { this.setData({ taskName: e.detail.value }); },
  onTaskDetailInput(e) { this.setData({ taskDetail: e.detail.value }); },
  onAssigneeChange(e) { this.setData({ assigneeIndex: e.detail.value }); },
  onDdlDateChange(e) { this.setData({ ddlDate: e.detail.value }); },
  onDdlTimeChange(e) { this.setData({ ddlTime: e.detail.value }); },

  async confirmPublish() {
    const {
      taskName, taskDetail, ddlDate, ddlTime,
      assigneeIndex, assigneeOptions, isPublishing
    } = this.data;

    if (isPublishing) return;

    const realName = taskName ?? ''
    if (!realName.trim()) {
      wx.showToast({ title: '请填写任务名称', icon: 'none' });
      return;
    }

    const groupId = app.globalData.currentGroupId || wx.getStorageSync('currentGroupId');
    if (!groupId) {
      wx.showToast({ title: '请先选择小组', icon: 'none' });
      return;
    }

    const selectedAssignee = assigneeOptions[assigneeIndex];
    if (!selectedAssignee) {
      wx.showToast({ title: '请选择指派对象', icon: 'none' });
      return;
    }

    const finalDdl = `${ddlDate} ${ddlTime}`;
    this.setData({ isPublishing: true });

    try {
      const t = await taskStore.getGroupTasks(groupId);
      const updatedTasks = { ...t };
      const isUnassigned = selectedAssignee.id === 'none';

      const newTaskBase = {
        id: 't' + Date.now(),
        title: taskName.trim(),
        detail: taskDetail.trim(),
        ddl: finalDdl,
      };

      if (isUnassigned) {
        updatedTasks.todo = [newTaskBase, ...(t.todo || [])];
        wx.showToast({ title: '已发布到待认领', icon: 'success' });
      } else {
        const newDoingTask = {
          ...newTaskBase,
          owner: {
            ch: selectedAssignee.ch,
            name: selectedAssignee.name,
            bg: selectedAssignee.bg,
            color: selectedAssignee.color
          },
          mine: false
        };
        updatedTasks.doing = [newDoingTask, ...(t.doing || [])];
        wx.showToast({ title: `已指派给${selectedAssignee.name}`, icon: 'success' });
      }

      await taskStore.setGroupTasks(groupId, updatedTasks);
      this.setData({ showTaskSheet: false, taskName: '', taskDetail: '' });
      await this.loadTasks();
    } catch (e) {
      console.error('发布任务失败', e);
      wx.showToast({ title: '发布失败', icon: 'none' });
    } finally {
      this.setData({ isPublishing: false });
    }
  },

  onTaskLongPress(e) {
    if (e.stopPropagation) e.stopPropagation();
    const { status, index } = e.currentTarget.dataset;
    if (status !== 'todo') return;

    const list = this.data.todoList;
    const task = list[index];
    if (!task) return;

    const groupId = app.globalData.currentGroupId || wx.getStorageSync('currentGroupId');
    this.setData({
      showTaskActionSheet: true,
      actionTask: task,
      actionGroupId: groupId
    });
  },

  closeTaskActionSheet() {
    this.setData({ showTaskActionSheet: false, actionTask: null });
  },

  async quickAssign(e) {
    const { name, ch, bg, color } = e.currentTarget.dataset;
    const { actionTask, actionGroupId } = this.data;
    if (!actionTask) return;

    try {
      const tasks = await taskStore.getGroupTasks(actionGroupId);
      tasks.todo = (tasks.todo || []).filter(t => t.id !== actionTask.id);
      tasks.doing = (tasks.doing || []).filter(t => t.id !== actionTask.id);

      const assignedTask = {
        ...actionTask,
        status: 'doing',
        owner: { name, ch, bg, color },
        mine: (app.globalData.userName || '').trim() === name.trim()
      };

      delete assignedTask.ddlText;
      delete assignedTask.ddlClass;

      tasks.doing = [assignedTask, ...(tasks.doing || [])];
      await taskStore.setGroupTasks(actionGroupId, tasks);
      this.closeTaskActionSheet();
      await this.loadTasks();
      wx.showToast({ title: `已指派给${name}`, icon: 'success' });
    } catch (e) {
      console.error('指派失败', e);
      wx.showToast({ title: '指派失败', icon: 'none' });
    }
  },

  confirmDeleteTask() {
    const { actionTask, actionGroupId } = this.data;
    if (!actionTask) return;

    wx.showModal({
      title: '确认删除任务？',
      content: `即将删除「${actionTask.title}」，该操作不可恢复！`,
      confirmText: '确认删除',
      confirmColor: '#E5484D',
      cancelText: '再想想',
      success: async (res) => {
        if (res.confirm) {
          try {
            const tasks = await taskStore.getGroupTasks(actionGroupId);
            tasks.todo = (tasks.todo || []).filter(t => t.id !== actionTask.id);
            tasks.doing = (tasks.doing || []).filter(t => t.id !== actionTask.id);
            tasks.done = (tasks.done || []).filter(t => t.id !== actionTask.id);

            await taskStore.setGroupTasks(actionGroupId, tasks);
            wx.removeStorageSync(`task_files_${actionTask.id}`);

            this.closeTaskActionSheet();
            await this.loadTasks();
            wx.showToast({ title: '任务已删除', icon: 'success' });
          } catch (e) {
            console.error('删除失败', e);
            wx.showToast({ title: '删除失败', icon: 'none' });
          }
        }
      }
    });
  },

  goToDetail(e) {
    const { id, status } = e.currentTarget.dataset;
    if (!id) {
      wx.showToast({ title: '任务信息异常', icon: 'none' });
      return;
    }
    wx.navigateTo({
      url: `/pages/task_detail/task_detail?id=${id}&status=${status || ''}`
    });
  },

  buildAssigneeOptions() {
    const groupId = app.globalData.currentGroupId || wx.getStorageSync('currentGroupId');
    if (!groupId) return [{ id: 'none', name: '不指派（放入待认领）' }];

    const groups = getCache('groups', []);
    const group = groups.find(g => (g._id || g.id) === groupId);
    const members = (group && group.members) ? group.members : [];
    const options = [{ id: 'none', name: '不指派（放入待认领）' }];

    members.forEach((m, i) => {
      const name = m.name || m.nickname || m.title || `成员${i + 1}`;
      options.push({
        id: m.id || m.openid || ('m' + i),
        name,
        ch: m.ch || name.charAt(0),
        bg: m.bg || '#E6F0FF',
        color: m.color || '#3B6FD4'
      });
    });

    return options;
  },

  // ================= ⭐ 反馈相关 =================

  async openFeedbackSheet() {
    const groupId = app.globalData.currentGroupId || wx.getStorageSync('currentGroupId');
    if (!groupId) {
      wx.showToast({ title: '请先选择小组', icon: 'none' });
      return;
    }

    if (this.data.isLeader) {
      // 组长：打开“相关反馈”列表弹窗
      this.setData({ showFeedbackSheet: true, feedbackLoading: true, feedbackList: [] });
      try {
        const res = await wx.cloud.callFunction({
          name: 'groupAction',
          data: { action: 'getFeedbacks', payload: { groupId: String(groupId) } }
        });
        const list = (res.result && res.result.data) || [];
        const formatted = list.map(item => ({
          ...item,
          timeText: this.formatTime(item.createTime)
        }));
        this.setData({ feedbackList: formatted });
      } catch (e) {
        console.error('获取反馈失败', e);
        wx.showToast({ title: '加载反馈失败', icon: 'none' });
      } finally {
        this.setData({ feedbackLoading: false });
      }
    } else {
      // 组员：打开提交反馈弹窗
      this.setData({
        showFeedbackSheet: true,
        feedbackReasonIndex: 0,
        feedbackContent: ''
      });
    }
  },

  closeFeedbackSheet() {
    this.setData({ showFeedbackSheet: false, feedbackList: [] });
  },

  onFeedbackReasonChange(e) {
    this.setData({ feedbackReasonIndex: Number(e.detail.value) });
  },

  onFeedbackContentInput(e) {
    this.setData({ feedbackContent: e.detail.value });
  },

  async submitFeedback() {
    const { feedbackReasons, feedbackReasonIndex, feedbackContent } = this.data;
    const content = (feedbackContent || '').trim();
    if (!content) {
      wx.showToast({ title: '请填写具体诉求', icon: 'none' });
      return;
    }

    const groupId = app.globalData.currentGroupId || wx.getStorageSync('currentGroupId');
    if (!groupId) {
      wx.showToast({ title: '请先选择小组', icon: 'none' });
      return;
    }

    const myName = (app.globalData.userName || wx.getStorageSync('userName') || '组员').trim();
    const reason = feedbackReasons[feedbackReasonIndex];

    try {
      wx.showLoading({ title: '发送中...' });
      const res = await wx.cloud.callFunction({
        name: 'groupAction',
        data: {
          action: 'addFeedback',
          payload: { groupId: String(groupId), reason, content, sender: myName }
        }
      });
      wx.hideLoading();

      if (!res.result || res.result.code !== 0) {
        throw new Error((res.result && res.result.msg) || '发送失败');
      }

      this.setData({ showFeedbackSheet: false, feedbackContent: '' });
      wx.showToast({ title: '已发送给组长', icon: 'success' });
    } catch (e) {
      console.error('反馈发送失败', e);
      wx.hideLoading();
      wx.showToast({ title: '发送失败，请稍后重试', icon: 'none' });
    }
  },

  async markFeedbackDone(e) {
    const { id } = e.currentTarget.dataset;
    if (!id) return;
    try {
      await wx.cloud.callFunction({
        name: 'groupAction',
        data: { action: 'markFeedbackDone', payload: { feedbackId: id } }
      });
      const list = this.data.feedbackList.map(item =>
        item._id === id ? { ...item, status: 'done' } : item
      );
      this.setData({ feedbackList: list });
      wx.showToast({ title: '已标记处理', icon: 'success' });
    } catch (err) {
      console.error(err);
      wx.showToast({ title: '操作失败', icon: 'none' });
    }
  },

  formatTime(dateObj) {
    if (!dateObj) return '';
    const d = new Date(dateObj);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const h = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${m}-${day} ${h}:${min}`;
  }
});
module.exports = {
  getCache,
}