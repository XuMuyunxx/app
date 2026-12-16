let boardPageConfig
global.Page = (cfg)=>{ boardPageConfig = cfg }

global.app = {
  globalData: {
    currentGroupId: 'g1',
    openid: 'test-openid'
  }
}

global.wx = {
  showToast: jest.fn(),
  showModal: jest.fn(),
  showActionSheet: jest.fn(),
  cloud: {
    callFunction: jest.fn(),
    database: jest.fn(() => ({
      collection: jest.fn(() => ({
        where: jest.fn(() => ({
          orderBy: jest.fn(() => ({
            get: jest.fn().mockResolvedValue({ data: [] })
          })),
          get: jest.fn().mockResolvedValue({ data: [] })
        })),
        orderBy: jest.fn(() => ({
          get: jest.fn().mockResolvedValue({ data: [] })
        })),
        get: jest.fn().mockResolvedValue({ data: [] })
      }))
    }))
  },
  getStorageSync: jest.fn(),
  setStorageSync: jest.fn(),
  removeStorageSync: jest.fn()
}

require('../pages/board/board')

const {
  parseDdl,
  loadTasks,
  confirmPublish,
  onTaskLongPress,
  quickAssign,
  confirmDeleteTask
} = boardPageConfig

describe('UT-PAGE-LOGIC-001 board 发布与指派动作', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  const makeCtx = (data = {}) => ({
    data: {
      isPublishing: false,
      newTaskName: '',
      currentGroup: null,
      assignee: 'none',
      members: [],
      todoList: [],
      isLeader: false,
      actionTask: null,
      ...data,
    },
    setData: jest.fn(),
    closeTaskActionSheet: jest.fn(),
    loadTasks: jest.fn(),
    parseDdl: jest.fn(),
    quickAssign: jest.fn(),
    confirmDeleteTask: jest.fn()
  })

  test('WB-LC-CP-01: isPublishing=true 直接返回', async () => {
    const ctx = makeCtx({ isPublishing: true })
    await confirmPublish.call(ctx, {})
    expect(ctx.setData).not.toHaveBeenCalled()
  })

  test('WB-LC-CP-02: 空任务名 -> 提示"请填写任务名称"', async () => {
    const ctx = makeCtx({ newTaskName: '' })
    await confirmPublish.call(ctx, {})
    expect(wx.showToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: '请填写任务名称' })
    )
  })

  test('WB-LC-CP-03: 无当前小组 -> 拦截', async () => {
    const ctx = makeCtx({ newTaskName: 'T1', currentGroup: null })
    await confirmPublish.call(ctx, {})
    expect(wx.showToast).toHaveBeenCalled()
  })

  test('WB-LC-CP-04: 无指派 none -> 发布成功不指派', async () => {
    const ctx = makeCtx({
      newTaskName: 'T1',
      currentGroup: { _id: 'g1' },
      assignee: 'none',
    })
    wx.cloud.callFunction.mockResolvedValue({ result: { code: 0 } })
    await confirmPublish.call(ctx, {})
    expect(wx.cloud.callFunction).toHaveBeenCalled()
  })

  test('WB-LC-CP-05: 指派成员 -> 发布成功带 assignee', async () => {
    const ctx = makeCtx({
      newTaskName: 'T1',
      currentGroup: { _id: 'g1' },
      assignee: 'u1',
      members: [{ openid: 'u1' }],
    })
    wx.cloud.callFunction.mockResolvedValue({ result: { code: 0 } })
    await confirmPublish.call(ctx, {})
    expect(wx.cloud.callFunction).toHaveBeenCalled()
  })

  test('WB-LC-BD-01: onTaskLongPress 非组长/状态不符时不弹窗', () => {
    const ctx = makeCtx({
      isLeader: false,
      todoList: [{ _id: 't1', status:'done' }]
    })
    const mockEvt = {
      currentTarget: { dataset: { status: 'done', index: 0 } }
    }
    onTaskLongPress.call(ctx, mockEvt)
    expect(wx.showActionSheet).not.toHaveBeenCalled()
  })

  test('WB-LC-BD-02: onTaskLongPress 组长且 todo 弹出指派/删除', () => {
    const ctx = makeCtx({
      isLeader: true,
      todoList: [{ _id: 't1', status:'todo' }],
      actionTask: null
    })
    const mockEvt = {
      currentTarget: { dataset: { status: 'todo', index: 0 } }
    }
    onTaskLongPress.call(ctx, mockEvt)
    expect(wx.showActionSheet).toHaveBeenCalled()
  })

  test('WB-LC-BD-03: quickAssign 无成员不执行', async () => {
    const ctx = makeCtx({ members: [] })
    const mockEvt = {
      currentTarget: { dataset: { name: '', ch: '', bg: '', color: '' } }
    }
    await quickAssign.call(ctx, mockEvt)
    expect(wx.cloud.callFunction).not.toHaveBeenCalled()
  })

  test('WB-LC-BD-04: confirmDeleteTask confirm=false 不删除', async () => {
    wx.showModal.mockImplementation(({ success }) => success({ confirm: false }))
    const ctx = makeCtx({ actionTask: { _id:'t1' } })
    await confirmDeleteTask.call(ctx)
    expect(wx.cloud.callFunction).not.toHaveBeenCalled()
  })

  test('WB-LC-BD-05: confirmDeleteTask confirm=true 调用删除', async () => {
    wx.showModal.mockImplementation(({ success }) => success({ confirm: true }))
    wx.cloud.callFunction.mockResolvedValue({ result: { code: 0 } })
    const ctx = makeCtx({ actionTask: { _id:'t1' } })
    await confirmDeleteTask.call(ctx)
    expect(wx.cloud.callFunction).toHaveBeenCalled()
  })
})





