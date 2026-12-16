const app = getApp();
const taskStore = require('../../utils/taskStore.js');

Page({
  data: {
    groups: [],
    showCreateSheet: false,
    showJoinSheet: false,
    totalPending: 0,
    alertTitle: '',
    alertDesc: '',
    hasAlert: false,
    newGroupName: '',
    newGroupCourse: '',
    joinPin: '',
    showConfirmJoin: false,
    pendingGroup: null,
    pinChecking: false,
    showNameModal: false,
    userNameInput: '',
    showMemberPanel: false,
    memberPanel: {
      groupTitle: '',
      members: [],
      isLeader: false,
      groupId: null
    }
  },

  parseDdl(ddl) {
    if (!ddl) return 0;
    const now = new Date();
    const year = now.getFullYear();
    const mToday = ddl.match(/今天\s*(\d{1,2}):(\d{2})/);
    if (mToday) return new Date(year, now.getMonth(), now.getDate(), +mToday[1], +mToday[2]).getTime();
    const mTomorrow = ddl.match(/明天\s*(\d{1,2}):(\d{2})/);
    if (mTomorrow) return new Date(year, now.getMonth(), now.getDate() + 1, +mTomorrow[1], +mTomorrow[2]).getTime();
    const mDate = ddl.match(/(\d{1,2})-(\d{1,2})\s*(\d{1,2}):(\d{2})/);
    if (mDate) return new Date(year, +mDate[1] - 1, +mDate[2], +mDate[3], +mDate[4]).getTime();
    return 0;
  },

  async onLoad() {
    const savedName = app.globalData.userName || wx.getStorageSync('userName') || '';
    if (!savedName) {
      this.setData({ showNameModal: true, userNameInput: '' });
    } else {
      app.globalData.userName = savedName;
      this.setData({ userNameInput: savedName });
    }
    await this.refreshAll();
  },

  async onShow() {
    await this.refreshAll();
  },

  async refreshAll() {
    wx.showLoading({ title: '加载中...' });
    try {
      const groups = await taskStore.getUserGroups();
      const decorated = await this.decorateGroups(groups);
      const overview = await this.buildOverview(groups);
      app.globalData.groups = groups;
      this.setData({
        groups: decorated,
        totalPending: overview.totalPending,
        alertTitle: overview.alertTitle,
        alertDesc: overview.alertDesc,
        hasAlert: overview.hasAlert
      });
    } catch (e) {
      console.error(e);
    } finally {
      wx.hideLoading();
    }
  },

  async buildOverview(groups) {
    const overview = { totalPending: 0, alertTitle: '', alertDesc: '', hasAlert: false };
    if (!groups || groups.length === 0) return overview;

    let urgent = null;
    for (const g of groups) {
      const tasks = await taskStore.getGroupTasks(g._id);
      const todo = tasks.todo || [];
      const doing = tasks.doing || [];
      overview.totalPending += todo.length + doing.length;
      [...doing, ...todo].forEach(t => {
        const ts = this.parseDdl(t.ddl);
        if (ts && (!urgent || ts < urgent.ts)) {
          urgent = { ts, text: t.title, groupTitle: g.title || g.name || '小组', ddl: t.ddl };
        }
      });
    }
    if (urgent) {
      overview.hasAlert = true;
      overview.alertTitle = `${urgent.ddl} 前需提交「${urgent.text}」`;
      overview.alertDesc = `${urgent.groupTitle} · 最近 DDL ${urgent.ddl}`;
    } else {
      overview.hasAlert = true;
      overview.alertTitle = '暂无紧急任务';
      overview.alertDesc = '所有任务进度良好，继续保持 👍';
    }
    return overview;
  },

  async decorateGroups(groups) {
    const result = [];
    const myOpenid = app.globalData.openid || wx.getStorageSync('openid') || '';
    const myName = (app.globalData.userName || wx.getStorageSync('userName') || '').trim();

    for (const g of (groups || [])) {
      const tasks = await taskStore.getGroupTasks(g._id);
      const stat = taskStore.getGroupStat(tasks);
      const todo = tasks.todo || [];
      const doing = tasks.doing || [];

      let nearestDdl = '';
      let nearestTs = Infinity;
      [...doing, ...todo].forEach(t => {
        const ts = this.parseDdl(t.ddl);
        if (ts && ts < nearestTs) {
          nearestTs = ts;
          nearestDdl = t.ddl;
        }
      });

      // ⭐ 核心：用 openid 精准判断组长
      const isLeader = !!(g.createBy && myOpenid && g.createBy === myOpenid);

      // ⭐ 动态标记成员是否是我自己
      const members = (g.members || []).map(m => ({
        ...m,
        isMe: myOpenid ? m.openid === myOpenid : m.name === myName
      }));

      result.push({
        ...g,
        id: g._id,
        members,
        role: isLeader ? '组长' : '组员',
        progress: stat.progressText,
        percent: stat.percent,
        ddl: nearestDdl || '暂无待办'
      });
    }
    return result;
  },

  openCreateSheet() { this.setData({ showCreateSheet: true, showJoinSheet: false, showConfirmJoin: false }); },
  closeCreateSheet() { this.setData({ showCreateSheet: false }); },
  openJoinSheet() { this.setData({ showJoinSheet: true, showCreateSheet: false, showConfirmJoin: false, joinPin: '' }); },
  closeJoinSheet() { this.setData({ showJoinSheet: false, joinPin: '', showConfirmJoin: false, pendingGroup: null }); },

  onNameInput(e) { this.setData({ newGroupName: e.detail.value }); },
  onCourseInput(e) { this.setData({ newGroupCourse: e.detail.value }); },

  onPinInput(e) {
    const value = (e.detail.value || '').trim().toUpperCase();
    this.setData({ joinPin: value });
    if (value.length === 6 && !this.data.showConfirmJoin) {
      this.autoVerifyPin(value);
    }
  },

  async autoVerifyPin(pin) {
    if (this.data.pinChecking) return;
    this.setData({ pinChecking: true });
    wx.showLoading({ title: '校验中...', mask: true });
    try {
      const target = await taskStore.findGroupByPin(pin);
      wx.hideLoading();
      if (target) {
        this.setData({ pinChecking: false, pendingGroup: target, showConfirmJoin: true });
      } else {
        this.setData({ pinChecking: false, pendingGroup: null, showConfirmJoin: false });
        wx.showToast({ title: '该小组不存在', icon: 'error', duration: 2000 });
      }
    } catch (e) {
      wx.hideLoading();
      this.setData({ pinChecking: false });
      wx.showToast({ title: '校验失败', icon: 'none' });
    }
  },

  async confirmJoinYes() {
    const group = this.data.pendingGroup;
    if (!group) return;
    const myName = (app.globalData.userName || wx.getStorageSync('userName') || '我').trim();
    try {
      await taskStore.joinGroup({
        groupId: group._id,
        userName: myName,
        char: myName.slice(0, 1),
        color: 'av-blue'
      });
      this.setData({ showConfirmJoin: false, showJoinSheet: false, pendingGroup: null, joinPin: '' });
      wx.showToast({ title: '已成功加入小组', icon: 'success' });
      await this.refreshAll();
    } catch (e) {
      wx.showToast({ title: '加入失败', icon: 'none' });
    }
  },

  confirmJoinNo() { this.setData({ showConfirmJoin: false, pendingGroup: null }); },

  goToBoard(e) {
    const groupId = e.currentTarget.dataset.id;
    app.globalData.currentGroupId = groupId;
    wx.setStorageSync('currentGroupId', groupId);
    wx.switchTab({ url: '/pages/board/board' });
  },

  async confirmCreate() {
    const { newGroupName, newGroupCourse } = this.data;
    if (!newGroupName || !newGroupCourse) {
      wx.showToast({ title: '请填写完整信息', icon: 'none' });
      return;
    }
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let pin = '';
    for (let i = 0; i < 6; i++) pin += chars.charAt(Math.floor(Math.random() * chars.length));

    const myName = (app.globalData.userName || wx.getStorageSync('userName') || '我').trim();
    try {
      await taskStore.createGroup({
        title: newGroupName,
        course: newGroupCourse,
        pin,
        userName: myName,
        char: myName.slice(0, 1),
        color: 'av-green'
      });
      this.setData({ newGroupName: '', newGroupCourse: '' });
      this.closeCreateSheet();
      wx.showModal({
        title: '创建成功',
        content: `已创建「${newGroupName}」\n组长：${myName}\n邀请口令：${pin}`,
        showCancel: false
      });
      await this.refreshAll();
    } catch (e) {
      wx.showToast({ title: '创建失败', icon: 'none' });
    }
  },

  onNameModalInput(e) { this.setData({ userNameInput: e.detail.value }); },

  confirmName() {
    const name = (this.data.userNameInput || '').trim();
    if (!name) {
      wx.showToast({ title: '请输入名字', icon: 'none' });
      return;
    }
    app.globalData.userName = name;
    wx.setStorageSync('userName', name);
    this.setData({ showNameModal: false });
    wx.showToast({ title: '已保存', icon: 'success' });
  },

  closeNameModal() {
    const name = app.globalData.userName || wx.getStorageSync('userName');
    if (!name) {
      wx.showToast({ title: '请先输入名字', icon: 'none' });
      return;
    }
    this.setData({ showNameModal: false });
  },

  onGroupLongPress(e) {
    const index = e.currentTarget.dataset.index;
    const group = this.data.groups[index];
    if (!group) return;
    this.setData({
      showMemberPanel: true,
      memberPanel: {
        groupTitle: group.title || group.name || '小组',
        groupId: group._id,
        isLeader: group.role === '组长',
        members: (group.members || []).map(m => ({
          char: m.char || (m.name ? m.name.slice(0, 1) : '?'),
          name: m.name || '',
          color: m.color || 'av-blue',
          isMe: !!m.isMe
        }))
      }
    });
  },

  closeMemberPanel() {
    this.setData({
      showMemberPanel: false,
      memberPanel: { groupTitle: '', members: [], isLeader: false, groupId: null }
    });
  },

  leaveOrDismissGroup() {
    const { groupId, isLeader, groupTitle } = this.data.memberPanel;
    if (!groupId) return;
    const isDismiss = isLeader;
    wx.showModal({
      title: isDismiss ? '确认解散小组？' : '确认退出小组？',
      content: isDismiss ? `即将解散「${groupTitle}」，所有成员将被移出，且该组的全部任务数据将被永久清空！` : `退出「${groupTitle}」后，你将无法查看该小组的看板和进度，确认退出吗？`,
      confirmText: isDismiss ? '确认解散' : '确认退出',
      confirmColor: '#E5484D',
      cancelText: '再想想',
      success: async (res) => {
        if (res.confirm) {
          try {
            if (isDismiss) {
              await taskStore.dismissGroup(groupId);
            } else {
              await taskStore.leaveGroup(groupId);
            }
            this.closeMemberPanel();
            await this.refreshAll();
            wx.showToast({ title: isDismiss ? '小组已解散' : '已退出小组', icon: 'success' });
          } catch (e) {
            wx.showToast({ title: '操作失败', icon: 'none' });
          }
        }
      }
    });
  }
});
module.exports = {
  parseDdl,
  buildOverview,
  decorateGroups,
}