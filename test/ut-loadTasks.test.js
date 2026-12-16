const board = require('../pages/board/board')
const { loadTasks } = board

describe('UT-PAGE-LOGIC-001 loadTasks DDL 分级', () => {
  const now = new Date('2026-05-20T10:00:00').getTime()

  beforeAll(() => {
    jest.useFakeTimers()
    jest.setSystemTime(now)
  })
  afterAll(() => jest.useRealTimers())

  test('WB-LC-LT-01: ddl≤0 -> 已归档/已逾期', () => {
    const tasks = [{ ddl: now - 1000, status: 'todo' }]
    const res = loadTasks(tasks, now)
    expect(res[0].ddlClass).toMatch(/archive|expired/)
  })

  test('WB-LC-LT-02: ≤24h -> ddl-urgent', () => {
    const tasks = [{ ddl: now + 12 * 3600 * 1000, status: 'todo' }]
    expect(loadTasks(tasks, now)[0].ddlClass).toBe('ddl-urgent')
  })

  test('WB-LC-LT-03: ≤48h -> ddl-light-red', () => {
    const tasks = [{ ddl: now + 36 * 3600 * 1000, status: 'todo' }]
    expect(loadTasks(tasks, now)[0].ddlClass).toBe('ddl-light-red')
  })

  test('WB-LC-LT-04: ≤120h -> ddl-yellow', () => {
    const tasks = [{ ddl: now + 96 * 3600 * 1000, status: 'todo' }]
    expect(loadTasks(tasks, now)[0].ddlClass).toBe('ddl-yellow')
  })

  test('WB-LC-LT-05: >120h -> ddl-green', () => {
    const tasks = [{ ddl: now + 200 * 3600 * 1000, status: 'todo' }]
    expect(loadTasks(tasks, now)[0].ddlClass).toBe('ddl-green')
  })
})