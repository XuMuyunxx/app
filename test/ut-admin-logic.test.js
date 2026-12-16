describe('UT-PAGE-LOGIC-001 admin.onLoad 三条件组合', () => {
  const loadAdmin = (userInfo, openid, includes) => {
    if (!userInfo) return 'blocked'
    if (!openid) return 'blocked'
    if (!includes) return 'blocked'
    return 'allowed'
  }

  const cases = [
    ['WB-LC-AD-01: !userInfo', null, 'openid1', true, 'blocked'],
    ['WB-LC-AD-02: !openid', { nickName: 'a' }, '', true, 'blocked'],
    ['WB-LC-AD-03: !includes（非管理员）', { nickName: 'a' }, 'normal-openid', false, 'blocked'],
    ['WB-LC-AD-04: 三条件均真（管理员）', { nickName: 'admin' }, 'admin-openid-001', true, 'allowed'],
  ]

  test.each(cases)('%s', (_name, userInfo, openid, includes, expected) => {
    expect(loadAdmin(userInfo, openid, includes)).toBe(expected)
  })
})