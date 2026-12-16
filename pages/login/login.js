// pages/login/login.js
Page({
  data: {},

  async handleLogin() {
    wx.showLoading({ title: '登录中...' });

    try {
      const res = await wx.cloud.callFunction({
        name: 'groupAction',
        data: { action: 'login' }
      });

      if (!res.result || res.result.code !== 0) {
        throw new Error((res.result && res.result.msg) || '登录失败');
      }

      const { openid, isAdmin } = res.result.data;

      // ⭐ 保存当前用户 openid，供后续判断组长/组员
      const app = getApp();
      app.globalData = app.globalData || {};
      app.globalData.openid = openid;
      wx.setStorageSync('openid', openid);

      wx.setStorageSync('userInfo', {
        name: wx.getStorageSync('userName') || '微信用户',
        openid
      });

      wx.hideLoading();

      if (isAdmin) {
        wx.showModal({
          title: '管理员身份识别',
          content: '检测到您是管理员，请选择要进入的界面：',
          cancelText: '进入主页',
          confirmText: '管理后台',
          confirmColor: '#07C160',
          success: (modalRes) => {
            if (modalRes.confirm) {
              wx.reLaunch({ url: '/pages/admin/admin' });
            } else if (modalRes.cancel) {
              wx.switchTab({ url: '/pages/home/home' });
            }
          }
        });
      } else {
        wx.showToast({ title: '登录成功', icon: 'success', duration: 800 });
        setTimeout(() => {
          wx.switchTab({ url: '/pages/home/home' });
        }, 800);
      }
    } catch (e) {
      console.error(e);
      wx.hideLoading();
      wx.showToast({ title: '微信登录失败', icon: 'none' });
    }
  }
});
