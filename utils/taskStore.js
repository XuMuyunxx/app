// utils/taskStore.js
const db = wx.cloud.database()
const COLLECTION = 'group_tasks'

async function getGroupTasks(groupId) {
  try {
    const res = await db.collection(COLLECTION).where({ groupId: String(groupId) }).get()
    if (res.data && res.data.length > 0) {
      const doc = res.data[0]
      return { todo: doc.todo || [], doing: doc.doing || [], done: doc.done || [] }
    }
    return { todo: [], doing: [], done: [] }
  } catch (e) {
    console.error(e)
    return { todo: [], doing: [], done: [] }
  }
}

async function setGroupTasks(groupId, tasks) {
  const res = await wx.cloud.callFunction({
    name: 'groupAction',
    data: { action: 'saveTasks', payload: { groupId: String(groupId), tasks } }
  })
  if (res.result.code !== 0) throw new Error(res.result.msg || 'saveTasks failed')
}

function getGroupStat(tasks) {
  const t = tasks || {}
  const todo = t.todo || []
  const doing = t.doing || []
  const done = t.done || []
  const total = todo.length + doing.length + done.length
  const doneCount = done.length
  return {
    todo: todo.length,
    doing: doing.length,
    done: doneCount,
    total,
    percent: total === 0 ? 0 : Math.round((doneCount / total) * 100),
    progressText: `${doneCount}/${total}`
  }
}

async function getUserGroups() {
  const res = await db.collection('groups').orderBy('createTime', 'desc').get()
  return res.data || []
}

async function createGroup(payload) {
  const res = await wx.cloud.callFunction({
    name: 'groupAction',
    data: { action: 'createGroup', payload }
  })
  if (res.result.code !== 0) throw new Error(res.result.msg)
  return res.result.data
}

async function findGroupByPin(pin) {
  const res = await db.collection('groups').where({ pin: String(pin).toUpperCase() }).get()
  return res.data && res.data.length > 0 ? res.data[0] : null
}

async function joinGroup(payload) {
  const res = await wx.cloud.callFunction({
    name: 'groupAction',
    data: { action: 'joinGroup', payload }
  })
  if (res.result.code !== 0) throw new Error(res.result.msg)
}

async function leaveGroup(groupId) {
  const res = await wx.cloud.callFunction({
    name: 'groupAction',
    data: { action: 'leaveGroup', payload: { groupId } }
  })
  if (res.result.code !== 0) throw new Error(res.result.msg)
}

async function dismissGroup(groupId) {
  const res = await wx.cloud.callFunction({
    name: 'groupAction',
    data: { action: 'dismissGroup', payload: { groupId } }
  })
  if (res.result.code !== 0) throw new Error(res.result.msg)
}

module.exports = {
  getGroupTasks,
  setGroupTasks,
  getGroupStat,
  getUserGroups,
  createGroup,
  findGroupByPin,
  joinGroup,
  leaveGroup,
  dismissGroup
}