const board = require('../pages/board/board')

describe('UT-PAGE-LOGIC-001 getCache 基本路径/循环测试', () => {
  beforeEach(() => {
    global.wx.getStorageSync.mockReset()
  })

  test('缓存命中返回缓存值', () => {
    global.wx.getStorageSync.mockReturnValue({ a: 1 })
    expect(board.getCache('k1', {})).toEqual({ a: 1 })
  })

  test('缓存未命中返回 fallback', () => {
    global.wx.getStorageSync.mockReturnValue('')
    expect(board.getCache('k1', { default: true })).toEqual({ default: true })
  })

  test('缓存为空值(null/undefined)回退 fallback', () => {
    global.wx.getStorageSync.mockReturnValue(null)
    expect(board.getCache('k1', 'fb')).toBe('fb')
    global.wx.getStorageSync.mockReturnValue(undefined)
    expect(board.getCache('k1', 'fb')).toBe('fb')
  })

  test('循环0次：不取多键', () => {
    global.wx.getStorageSync.mockReturnValue(0)
    expect(board.getCache('k1', 99)).toBe(0)
  })
})