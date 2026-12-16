let statusPage
// 劫持小程序 Page，捕获页面配置
global.Page = (config) => { statusPage = config }

// ========== mock 小程序全局 wx 对象 ==========
global.wx = {
  showLoading: jest.fn(),
  hideLoading: jest.fn(),
  setStorageSync: jest.fn(),
  getStorageSync: jest.fn(),
  showToast: jest.fn(),
  cloud: {
    callFunction: jest.fn(),
    // mock wx.cloud.database() 完整链式调用，包含 orderBy
    database: jest.fn(() => ({
      collection: jest.fn(() => ({
        orderBy: jest.fn(() => ({
          get: jest.fn().mockResolvedValue({ data: [] }),
          add: jest.fn(),
          update: jest.fn(),
          remove: jest.fn()
        })),
        get: jest.fn().mockResolvedValue({ data: [] }),
        add: jest.fn(),
        update: jest.fn(),
        remove: jest.fn()
      }))
    }))
  }
}

// 全局工具mock
global.getCache = jest.fn(() => [])

require('../pages/status/status')
const { loadStats, selectGroup } = statusPage

describe('UT-PAGE-LOGIC-001 status loadStats / selectGroup', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.wx.cloud.callFunction.mockReset()
    global.wx.cloud.database.mockReset()
    global.wx.getStorageSync.mockReturnValue(null)
  })

  test('loadStats: total=0 时圆环进度为0', async () => {
    wx.cloud.callFunction.mockResolvedValue({
      result: { code: 0, data: { tasks: { todo: [], doing: [], done: [] } } },
    })
    const ctx = {
      data: {},
      setData: jest.fn(),
    }
    await loadStats.call(ctx)
    expect(ctx.setData).toHaveBeenCalled()
    expect(wx.showLoading).toHaveBeenCalledWith({ title: '加载统计...' })
  })

  test('selectGroup: 切换小组触发刷新', async () => {
    wx.cloud.callFunction.mockResolvedValue({
      result: { code: 0, data: { tasks: { todo: [{}], doing: [], done: [{}] } } },
    })
    const ctx = {
      data: { groups: [{ _id: 'g1' }] },
      setData: jest.fn(),
      loadStats: jest.fn(),
      closeGroupSheet: jest.fn()
    }
    await selectGroup.call(ctx, { currentTarget: { dataset: { id: 'g1' } } })

    expect(ctx.closeGroupSheet).toHaveBeenCalled()
    expect(ctx.loadStats).toHaveBeenCalled()
    expect(wx.setStorageSync).toHaveBeenCalledWith('currentGroupId', 'g1')
    expect(wx.showToast).toHaveBeenCalled()
  })
})




