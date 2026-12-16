global.wx = {
  cloud: {
    database: jest.fn(() => ({
      collection: jest.fn(() => ({
        doc: jest.fn(() => ({
          get: jest.fn().mockResolvedValue({ data: {} }),
          update: jest.fn().mockResolvedValue({ stats: { updated: 1 } }),
          set: jest.fn().mockResolvedValue({}),
          remove: jest.fn().mockResolvedValue({}),
        })),
        where: jest.fn(() => ({
          get: jest.fn().mockResolvedValue({ data: [] }),
          update: jest.fn().mockResolvedValue({ stats: { updated: 1 } }),
        })),
        add: jest.fn().mockResolvedValue({ _id: 'mock-id' }),
        get: jest.fn().mockResolvedValue({ data: [] }),
      })),
    })),
    callFunction: jest.fn().mockResolvedValue({ result: { code: 0, data: {} } }),
  },
  getStorageSync: jest.fn(() => ''),
  setStorageSync: jest.fn(),
  removeStorageSync: jest.fn(),
  showToast: jest.fn(),
  showModal: jest.fn(),
  showActionSheet: jest.fn(),
  navigateTo: jest.fn(),
  redirectTo: jest.fn(),
  switchTab: jest.fn(),
  navigateBack: jest.fn(),
}

global.getApp = () => ({
  globalData: {
    userInfo: { nickName: 'test-user' },
    openid: 'test-openid',
    isAdmin: false,
    adminOpenids: [],
  },
})

global.Page = (config) => {
  global.__pageConfig = config
}
global.Component = (config) => {
  global.__componentConfig = config
}