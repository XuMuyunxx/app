const app = getApp();
const taskStore = require('../../utils/taskStore.js');

Page({
  data: {
    statusBarHeight: 20,
    taskId: '',
    groupName: '',
    task: {
      title: '加载中...',
      detail: '',
      ddl: '',
      status: '',
      statusText: '',
      statusClass: '',
      isUrgent: false,
      remainingTime: '',
      owner: { ch: '?', name: '未知', bg: '#F5F5F5', color: '#999' }
    },
    fileList: []
  },

  onLoad(options) {
    const systemInfo = wx.getSystemInfoSync();
    this.setData({
      statusBarHeight: systemInfo.statusBarHeight || 20,
      taskId: options.id
    });
    this.loadTaskData(options.id, options.status);
  },

  async loadTaskData(taskId, initialStatus) {
    const groupId = app.globalData.currentGroupId || wx.getStorageSync('currentGroupId');
    if (!groupId) {
      wx.showToast({ title: '小组信息缺失', icon: 'none' });
      return;
    }

    let groups = app.globalData.groups || wx.getStorageSync('groups') || [];
    if (!groups || groups.length === 0) {
      groups = await taskStore.getUserGroups();
      app.globalData.groups = groups;
    }
    const currentGroup = groups.find(g => (g._id || g.id) === groupId);
    const groupName = currentGroup ? (currentGroup.title || currentGroup.name) : '未知小组';

    let tasks = { todo: [], doing: [], done: [] };
    try {
      tasks = await taskStore.getGroupTasks(groupId);
    } catch (e) {
      console.error(e);
    }

    let foundTask = null;
    let finalStatus = initialStatus;
    ['todo', 'doing', 'done'].forEach(statusKey => {
      const list = tasks[statusKey] || [];
      const t = list.find(item => item.id === taskId);
      if (t) {
        foundTask = t;
        finalStatus = statusKey;
      }
    });

    if (!foundTask) {
      wx.showToast({ title: '任务不存在或已删除', icon: 'none' });
      setTimeout(() => this.goBack(), 1500);
      return;
    }

    let statusText = '待认领';
    let statusClass = 'todo';
    if (finalStatus === 'doing') { statusText = '进行中'; statusClass = 'doing'; }
    if (finalStatus === 'done') { statusText = '已完成'; statusClass = 'done'; }

    let owner = { ch: '+', name: '未认领', bg: '#F5F5F5', color: '#B0B0B0' };
    if (finalStatus !== 'todo' && foundTask.owner) {
      owner = foundTask.owner;
    }

    let isUrgent = false;
    let remainingTime = '';
    if (finalStatus !== 'done') {
      const ddlTimestamp = this.parseDdl(foundTask.ddl);
      const now = Date.now();
      if (ddlTimestamp > now) {
        const diffHours = (ddlTimestamp - now) / (1000 * 60 * 60);
        if (diffHours <= 24) {
          isUrgent = true;
          remainingTime = diffHours > 1 ? `${Math.floor(diffHours)}h` : '不足1h';
        }
      }
    }

    const fileCacheKey = `task_files_${taskId}`;
    let fileList = wx.getStorageSync(fileCacheKey) || [];

    this.setData({
      groupName,
      task: {
        ...foundTask,
        status: finalStatus,
        isUrgent,
        remainingTime,
        owner,
        statusText,
        statusClass,
      },
      fileList
    });
  },

  uploadFile() {
    const { task } = this.data;
    if (task.status === 'todo') {
      wx.showToast({ title: '请先认领任务', icon: 'none' });
      return;
    }

    wx.chooseMessageFile({
      count: 1,
      type: 'all',
      success: (res) => {
        const tempFile = res.tempFiles[0];
        const fs = wx.getFileSystemManager();
        const fileName = `file_${Date.now()}_${tempFile.name}`;
        const savePath = `${wx.env.USER_DATA_PATH}/${fileName}`;

        wx.showLoading({ title: '保存中...' });
        fs.copyFile({
          srcPath: tempFile.path,
          destPath: savePath,
          success: () => {
            wx.hideLoading();
            const myName = (app.globalData.userName || wx.getStorageSync('userName') || '我').trim();
            const now = new Date();
            const dateStr = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            let sizeStr = tempFile.size < 1024 * 1024
              ? (tempFile.size / 1024).toFixed(1) + ' KB'
              : (tempFile.size / (1024 * 1024)).toFixed(1) + ' MB';

            const newFile = {
              id: 'f' + Date.now(),
              name: tempFile.name,
              size: sizeStr,
              uploader: myName,
              date: dateStr,
              localPath: savePath
            };

            const fileCacheKey = `task_files_${task.id}`;
            const updatedList = [newFile, ...this.data.fileList];
            wx.setStorageSync(fileCacheKey, updatedList);
            this.setData({ fileList: updatedList });
            wx.showToast({ title: '上传成功', icon: 'success' });
          },
          fail: (err) => {
            wx.hideLoading();
            console.error(err);
            wx.showToast({ title: '保存失败', icon: 'none' });
          }
        });
      }
    });
  },

  downloadFile(e) {
    const file = e.currentTarget.dataset.file;
    if (!file) return;

    if (file.localPath) {
      wx.showLoading({ title: '打开中...' });
      wx.openDocument({
        filePath: file.localPath,
        showMenu: true,
        success: () => wx.hideLoading(),
        fail: () => {
          wx.hideLoading();
          wx.showToast({ title: '格式不支持预览', icon: 'none' });
        }
      });
      return;
    }

    if (file.url) {
      wx.showLoading({ title: '下载中...' });
      wx.downloadFile({
        url: file.url,
        success: (res) => {
          if (res.statusCode === 200) {
            wx.openDocument({
              filePath: res.tempFilePath,
              showMenu: true,
              success: () => wx.hideLoading(),
              fail: () => {
                wx.hideLoading();
                wx.showToast({ title: '无法预览此格式', icon: 'none' });
              }
            });
          }
        },
        fail: () => {
          wx.hideLoading();
          wx.showToast({ title: '下载失败', icon: 'none' });
        }
      });
    }
  },

  parseDdl(ddl) {
    if (!ddl) return 0;
    const now = new Date();
    const year = now.getFullYear();
    let m = ddl.match(/今天\s*(\d{1,2}):(\d{2})/);
    if (m) return new Date(year, now.getMonth(), now.getDate(), +m[1], +m[2]).getTime();
    m = ddl.match(/明天\s*(\d{1,2}):(\d{2})/);
    if (m) return new Date(year, now.getMonth(), now.getDate() + 1, +m[1], +m[2]).getTime();
    m = ddl.match(/(\d{1,2})-(\d{1,2})\s*(\d{1,2}):(\d{2})/);
    if (m) return new Date(year, +m[1] - 1, +m[2], +m[3], +m[4]).getTime();
    return 0;
  },

  goBack() {
    wx.navigateBack({ delta: 1 });
  },

  // 注意：原文件有两个重复的 uploadFile/downloadFile，下面只保留核心方法
  async claimTask() {
    const { task } = this.data;
    const groupId = app.globalData.currentGroupId || wx.getStorageSync('currentGroupId');
    if (!groupId || !task.id) return;

    try {
      const tasks = await taskStore.getGroupTasks(groupId);
      tasks.todo = (tasks.todo || []).filter(t => t.id !== task.id);

      const myName = (app.globalData.userName || wx.getStorageSync('userName') || '我').trim();
      const claimedTask = {
        ...task,
        status: 'doing',
        mine: true,
        owner: {
          ch: myName.charAt(0),
          name: myName,
          bg: '#E8F8EF',
          color: '#07C160'
        }
      };

      delete claimedTask.statusText;
      delete claimedTask.statusClass;
      delete claimedTask.isUrgent;
      delete claimedTask.remainingTime;

      tasks.doing = [claimedTask, ...(tasks.doing || [])];
      await taskStore.setGroupTasks(groupId, tasks);

      wx.showToast({ title: '认领成功，已进入进行中', icon: 'success' });
      this.loadTaskData(task.id, 'doing');
    } catch (e) {
      console.error(e);
      wx.showToast({ title: '认领失败', icon: 'none' });
    }
  },

  async toggleComplete() {
    const { task } = this.data;
    const groupId = app.globalData.currentGroupId || wx.getStorageSync('currentGroupId');
    if (!groupId || !task.id) return;

    const isDone = task.status === 'done';
    try {
      const tasks = await taskStore.getGroupTasks(groupId);

      if (isDone) {
        tasks.done = (tasks.done || []).filter(t => t.id !== task.id);
        const restoredTask = { ...task, status: 'doing' };
        delete restoredTask.statusText;
        delete restoredTask.statusClass;
        delete restoredTask.isUrgent;
        delete restoredTask.remainingTime;
        delete restoredTask.date;
        tasks.doing = [restoredTask, ...(tasks.doing || [])];
      } else {
        tasks.doing = (tasks.doing || []).filter(t => t.id !== task.id);
        const doneTask = { ...task, status: 'done', date: '今天' };
        delete doneTask.statusText;
        delete doneTask.statusClass;
        delete doneTask.isUrgent;
        delete doneTask.remainingTime;
        tasks.done = [doneTask, ...(tasks.done || [])];
      }

      await taskStore.setGroupTasks(groupId, tasks);

      wx.showToast({
        title: isDone ? '已取消完成' : '任务已完成',
        icon: 'success',
        duration: 1500
      });

      this.loadTaskData(task.id, tasks.done.some(t => t.id === task.id) ? 'done' : 'doing');
    } catch (e) {
      console.error(e);
      wx.showToast({ title: '操作失败', icon: 'none' });
    }
  }
});