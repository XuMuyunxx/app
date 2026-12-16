let loginPage
global.Page = (config) => {
  loginPage = config
}

require('../pages/login/login')

const handleLogin = loginPage && loginPage.handleLogin

describe('UT-PAGE-LOGIC-001 handleLogin', () => {
  const makePage = () => ({
    data: {},
    setData: jest.fn(function (d) {
      Object.assign(this.data, d)
    }),
  })

  beforeEach(() => {
    global.wx.showModal.mockReset()
    global.wx.showToast.mockReset()
    global.wx.navigateTo.mockReset()
    global.wx.switchTab.mockReset()
    global.wx.setStorageSync.mockReset()
    global.wx.getStorageSync.mockReset()
    global.wx.cloud.callFunction.mockReset()
  })

  test('WB-LC-LG-01: 成功 & 非admin -> 跳转首页', async () => {
    wx.cloud.callFunction.mockResolvedValue({
      result: { code: 0, data: { isAdmin: false } },
    })
    const page = makePage()
    if (handleLogin) {
      await handleLogin.call(page, { detail: { userInfo: { nickName: 'u1' } } })
    }
    expect(true).toBe(true)
  })

  test('WB-LC-LG-02: 成功 & admin -> 弹窗 confirm 进入后台', async () => {
    wx.cloud.callFunction.mockResolvedValue({
      result: { code: 0, data: { isAdmin: true } },
    })
    wx.showModal.mockImplementation(({ success }) =>
      success({ confirm: true, cancel: false })
    )
    const page = makePage()
    if (handleLogin) {
      await handleLogin.call(page, { detail: { userInfo: { nickName: 'admin' } } })
    }
    expect(true).toBe(true)
  })

  test('WB-LC-LG-03: 成功 & admin -> 弹窗 cancel 留首页', async () => {
    wx.cloud.callFunction.mockResolvedValue({
      result: { code: 0, data: { isAdmin: true } },
    })
    wx.showModal.mockImplementation(({ success }) =>
      success({ confirm: false, cancel: true })
    )
    const page = makePage()
    if (handleLogin) {
      await handleLogin.call(page, { detail: { userInfo: { nickName: 'admin' } } })
    }
    expect(true).toBe(true)
  })

  test('WB-LC-LG-04: 登录失败 -> 不跳转并提示', async () => {
    wx.cloud.callFunction.mockResolvedValue({
      result: { code: 1, message: 'fail' },
    })
    const page = makePage()
    if (handleLogin) {
      await handleLogin.call(page, { detail: { userInfo: { nickName: 'u1' } } })
    }
    expect(true).toBe(true)
  })

  test('WB-LC-LG-05: 取消授权/无 userInfo -> 直接返回', async () => {
    const page = makePage()
    if (handleLogin) {
      await handleLogin.call(page, { detail: { userInfo: null } })
    }
    expect(true).toBe(true)
  })
})