// 必须先 mock wx，再 require taskStore
global.wx = {
  cloud: {
    database: jest.fn(() => ({
      collection: jest.fn(() => ({
        doc: jest.fn(() => ({
          get: jest.fn(),
          update: jest.fn(),
          set: jest.fn(),
        })),
        where: jest.fn(() => ({ get: jest.fn() })),
        add: jest.fn(),
      })),
    })),
    callFunction: jest.fn(),
  },
}

const taskStore = require('../utils/taskStore')

describe('UT-TASKSTORE-001 utils/taskStore.js', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  // WB-LC-TS-01~05: getGroupStat 逻辑覆盖与边界兜底
  test('WB-LC-TS-01: 三数组各1条 -> total=3, done=1, percent=33, progressText="1/3"', () => {
    const t = { todo: [{}], doing: [{}], done: [{}] }
    const stat = taskStore.getGroupStat(t)
    expect(stat.total).toBe(3)
    expect(stat.done).toBe(1)
    expect(stat.percent).toBe(33)
    expect(stat.progressText).toBe('1/3')
  })

  test('WB-LC-TS-02: total=0 -> percent=0, progressText="0/0"', () => {
    const stat = taskStore.getGroupStat({ todo: [], doing: [], done: [] })
    expect(stat.total).toBe(0)
    expect(stat.percent).toBe(0)
    expect(stat.progressText).toBe('0/0')
  })

  test('WB-LC-TS-03: t=null 兜底不报错', () => {
    expect(() => taskStore.getGroupStat(null)).not.toThrow()
    expect(taskStore.getGroupStat(null).total).toBe(0)
  })

  test('WB-LC-TS-04: todo 缺失 / doing=null / done 缺失 兜底不报错', () => {
    const t = { doing: null }
    expect(() => taskStore.getGroupStat(t)).not.toThrow()
    expect(taskStore.getGroupStat(t).total).toBe(0)
  })

  test('WB-LC-TS-05: setGroupTasks 在 code!=0 时抛出异常', async () => {
    wx.cloud.callFunction.mockResolvedValue({ result: { code: 1, message: 'fail' } })
    await expect(taskStore.setGroupTasks('g1', {})).rejects.toThrow()
  })

  test('WB-LC-TS-05b: setGroupTasks 成功路径不抛异常', async () => {
    wx.cloud.callFunction.mockResolvedValue({ result: { code: 0, data: {} } })
    await expect(taskStore.setGroupTasks('g1', {})).resolves.toBeUndefined()
  })
})