// pages/admin/admin.js
Page({
  data: {},

  onLoad() {
    // 1. 获取本地缓存中的用户信息
    const userInfo = wx.getStorageSync('userInfo');
    
    // 2. 设定管理员白名单（必须与 login.js 里的一致）
    const ADMIN_OPENIDS = ['admin_openid_888'];

    // 3. 检查：如果没有登录信息，或者 OpenID 不在白名单里，直接拦截
    if (!userInfo || !userInfo.openid || !ADMIN_OPENIDS.includes(userInfo.openid)) {
      wx.showModal({
        title: '访问被拒绝',
        content: '您没有管理员权限，无法访问此页面。',
        showCancel: false,
        success: () => {
          // 踢回首页
          wx.switchTab({ url: '/pages/home/home' });
        }
      });
    }
  },

  // 刷新数据
  refreshData() {
    wx.showToast({ title: '已刷新全部数据', icon: 'none' });
  },

  // 点击九宫格入口
  handleMenuTap(e) {
    const name = e.currentTarget.dataset.name;
    wx.showToast({ title: '打开 ' + name, icon: 'none' });
  },

  // 导出报告
  exportReport() {
    wx.showToast({ title: '已导出运营报告', icon: 'none' });
  },

  // 审计日志
  viewAuditLog() {
    wx.showToast({ title: '打开审计日志', icon: 'none' });
  }
});