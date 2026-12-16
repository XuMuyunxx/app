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
  }
  return fallback;
}

Page({
  data: {
    statusBarHeight: 20,
    groupName: '未知小组',
    currentGroupId: '',
    groups: [],
    showGroupSheet: false,

    totalTasks: 0,
    doneTasks: 0,
    doingTasks: 0,
    todoTasks: 0,
    percent: 0,
    members: []
  },

  onLoad() {
    const systemInfo = wx.getSystemInfoSync();
    this.setData({ statusBarHeight: systemInfo.statusBarHeight || 20 });
  },

  async onShow() {
    await this.loadStats();
  },

  async loadStats() {
    wx.showLoading({ title: '加载统计...' });

    try {
      let groups = getCache('groups', []);
      if (!groups || groups.length === 0) {
        groups = await taskStore.getUserGroups();
        app.globalData = app.globalData || {};
        app.globalData.groups = groups;
      }

      let groupId = getCache('currentGroupId', null);
      if (!groupId && groups.length > 0) {
        groupId = groups[0]._id || groups[0].id;
        app.globalData.currentGroupId = groupId;
        wx.setStorageSync('currentGroupId', groupId);
      }

      if (!groupId || groups.length === 0) {
        this.setData({
          groupName: '暂无小组',
          currentGroupId: '',
          groups: [],
          totalTasks: 0,
          doneTasks: 0,
          doingTasks: 0,
          todoTasks: 0,
          percent: 0,
          members: []
        });
        return;
      }

      const currentGroup = groups.find(g => (g._id || g.id) === groupId) || groups[0];
      const groupName = currentGroup.title || currentGroup.name || '未知小组';

      const mappedGroups = groups.map(g => ({
        id: g._id || g.id,
        name: g.title || g.name || '未知小组'
      }));

      const tasks = await taskStore.getGroupTasks(groupId);
      const todo = tasks.todo || [];
      const doing = tasks.doing || [];
      const done = tasks.done || [];

      const total = todo.length + doing.length + done.length;
      const doneCount = done.length;
      const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);

      // ⭐ 按 openid 动态识别身份
      const myOpenid = app.globalData.openid || wx.getStorageSync('openid') || '';
      const groupCreateBy = currentGroup.createBy || '';

      const membersMap = {};
      (currentGroup.members || []).forEach(m => {
        const name = m.name || m.nickname || '未知';
        const isMe = myOpenid ? m.openid === myOpenid : !!m.isMe;
        const isLeader = !!(myOpenid && groupCreateBy && groupCreateBy === m.openid);

        membersMap[name] = {
          name,
          role: isLeader ? '组长' : (isMe ? '我' : '组员'),
          initial: m.char || name.slice(0, 1),
          bg: m.bg || '#E6F0FF',
          color: m.color || '#3B6FD4',
          done: 0,
          total: 0
        };
      });

      [...doing, ...done].forEach(t => {
        const ownerName = t.owner ? t.owner.name : null;
        if (!ownerName) return;

        if (!membersMap[ownerName]) {
          const isLeader = !!(myOpenid && groupCreateBy && t.owner.openid === myOpenid);
          membersMap[ownerName] = {
            name: ownerName,
            role: isLeader ? '组长' : '组员',
            initial: t.owner.ch || ownerName.slice(0, 1),
            bg: t.owner.bg || '#E6F0FF',
            color: t.owner.color || '#3B6FD4',
            done: 0,
            total: 0
          };
        }

        membersMap[ownerName].total += 1;
        if (t.status === 'done' || done.some(d => d.id === t.id)) {
          membersMap[ownerName].done += 1;
        }
      });

      const membersArr = Object.values(membersMap).sort((a, b) => b.done - a.done);

      this.setData({
        groupName,
        currentGroupId: groupId,
        groups: mappedGroups,
        totalTasks: total,
        doneTasks: doneCount,
        doingTasks: doing.length,
        todoTasks: todo.length,
        percent,
        members: membersArr
      });
    } catch (e) {
      console.error('加载统计失败', e);
    } finally {
      wx.hideLoading();
    }
  },

  toggleGroupSheet() {
    if (this.data.groups.length === 0) {
      wx.showToast({ title: '暂无小组可切换', icon: 'none' });
      return;
    }
    this.setData({ showGroupSheet: !this.data.showGroupSheet });
  },

  closeGroupSheet() {
    this.setData({ showGroupSheet: false });
  },

  selectGroup(e) {
    const { id } = e.currentTarget.dataset;
    if (!id || id === this.data.currentGroupId) {
      this.closeGroupSheet();
      return;
    }

    app.globalData = app.globalData || {};
    app.globalData.currentGroupId = id;
    wx.setStorageSync('currentGroupId', id);

    this.closeGroupSheet();
    this.loadStats();
    wx.showToast({ title: '已切换小组', icon: 'success' });
  },

  exportSheet() {
    wx.showToast({ title: '贡献表已生成，发送至微信', icon: 'none' });
  }
});
  module.exports = {
    getCache,
  }