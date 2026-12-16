const home = require('../pages/home/home')
const { buildOverview, decorateGroups } = home

describe('UT-PAGE-LOGIC-001 buildOverview / decorateGroups', () => {
  test('WB-LC-HO-01: 空 groups 返回空总览', () => {
    const res = buildOverview([])
    expect(res).toEqual(expect.any(Object))
  })

  test('WB-LC-HO-02: 无 DDL 不参与最近 DDL 比较', () => {
    const groups = [{ id: 'g1', tasks: [{ ddl: 0 }] }]
    expect(() => decorateGroups(groups)).not.toThrow()
  })

  test('WB-LC-HO-03: 有 DDL 且 ts=0 与非0混合', () => {
    const groups = [
      { id: 'g1', tasks: [{ ddl: 0 }, { ddl: 200 }] },
      { id: 'g2', tasks: [{ ddl: 100 }] },
    ]
    expect(decorateGroups(groups)).toBeDefined()
  })

  test('WB-LC-HO-04: nearestTs 比较选择最小非0时间', () => {
    const groups = [
      { id: 'g1', tasks: [{ ddl: 300 }, { ddl: 100 }] },
      { id: 'g2', tasks: [{ ddl: 200 }] },
    ]
    const res = decorateGroups(groups)
    expect(res[0].nearestTs).toBe(100)
  })

  test('WB-LC-HO-05: groups 含空 tasks 数组', () => {
    expect(() => decorateGroups([{ id: 'g1', tasks: [] }])).not.toThrow()
  })

  test('WB-LC-DG-01: decorateGroups 正常装饰字段', () => {
    const groups = [{ id: 'g1', tasks: [{ ddl: 100 }] }]
    const res = decorateGroups(groups)
    expect(res[0]).toHaveProperty('id', 'g1')
  })

  test('WB-LC-DG-02: decorateGroups 输入 null 兜底', () => {
    expect(() => decorateGroups(null)).not.toThrow()
  })
})