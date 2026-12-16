const board = require('../pages/board/board')
const { parseDdl } = board

describe('UT-PAGE-LOGIC-001 parseDdl', () => {
  beforeAll(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-05-20T10:00:00'))
  })
  afterAll(() => jest.useRealTimers())

  test('WB-LC-PD-01: 空串返回0', () => {
    expect(parseDdl('')).toBe(0)
  })

  test('WB-LC-PD-02: "今天 18:00" -> 当日18:00时间戳', () => {
    expect(parseDdl('今天 18:00')).toBe(new Date('2026-05-20T18:00:00').getTime())
  })

  test('WB-LC-PD-03: "明天 09:30" -> 次日09:30时间戳', () => {
    expect(parseDdl('明天 09:30')).toBe(new Date('2026-05-21T09:30:00').getTime())
  })

  test('WB-LC-PD-04: "05-20 12:00" -> 当年时间戳', () => {
    expect(parseDdl('05-20 12:00')).toBe(new Date('2026-05-20T12:00:00').getTime())
  })

  test('WB-LC-PD-05: "2026-05-25 23:59" -> 指定时间戳', () => {
    expect(parseDdl('2026-05-25 23:59')).toBe(new Date('2026-05-25T23:59:00').getTime())
  })

  test('WB-LC-HD-01: 非法输入返回0', () => {
    expect(parseDdl('invalid-ddl')).toBe(0)
  })

  test('WB-LC-HD-02: null/undefined 返回0', () => {
    expect(parseDdl(null)).toBe(0)
    expect(parseDdl(undefined)).toBe(0)
  })
})