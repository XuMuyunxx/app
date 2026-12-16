// app.js
App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库')
    } else {
      wx.cloud.init({
        env: 'cloud1-d0gxmvw9d5bdd40f5',
        traceUser: true
      })
    }
  },
  globalData: {
    groups: [],
    currentGroupId: ''
  }
})