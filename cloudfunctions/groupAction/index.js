const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

// 管理员 OpenID 列表（必须加引号）
const ADMIN_OPENIDS = [
  'o9DHuxQXsubtwzgRQbl02JAB1Ekk'
]

exports.main = async (event, context) => {
  const { action, payload = {} } = event
  const { OPENID } = cloud.getWXContext()

  try {
    switch (action) {
      case 'login': {
        return {
          code: 0,
          data: {
            openid: OPENID,
            isAdmin: ADMIN_OPENIDS.includes(OPENID)
          }
        }
      }

      case 'createGroup': {
        const { title, course, pin, userName, char, color } = payload
        const res = await db.collection('groups').add({
          data: {
            title,
            course,
            pin: String(pin).toUpperCase(),
            members: [{ char, name: userName, color, isMe: true, openid: OPENID }],
            createBy: OPENID,
            createTime: db.serverDate()
          }
        })

        await db.collection('group_tasks').add({
          data: {
            groupId: String(res._id),
            todo: [],
            doing: [],
            done: [],
            createTime: db.serverDate(),
            updateTime: db.serverDate()
          }
        })

        return { code: 0, data: { _id: res._id } }
      }

      case 'joinGroup': {
        const { groupId, userName, char, color } = payload
        const groupIdStr = String(groupId)
        const groupDoc = await db.collection('groups').doc(groupIdStr).get()
        const members = groupDoc.data.members || []

        if (!members.some(m => m.openid === OPENID)) {
          members.push({ char, name: userName, color, isMe: false, openid: OPENID })
          await db.collection('groups').doc(groupIdStr).update({ data: { members } })
        }
        return { code: 0 }
      }

      case 'leaveGroup': {
        const { groupId } = payload
        const groupIdStr = String(groupId)
        const groupDoc = await db.collection('groups').doc(groupIdStr).get()
        const members = (groupDoc.data.members || []).filter(m => m.openid !== OPENID)
        await db.collection('groups').doc(groupIdStr).update({ data: { members } })
        return { code: 0 }
      }

      case 'dismissGroup': {
        const { groupId } = payload
        const groupIdStr = String(groupId)
        await db.collection('groups').doc(groupIdStr).remove()
        await db.collection('group_tasks').where({ groupId: groupIdStr }).remove()
        await db.collection('feedbacks').where({ groupId: groupIdStr }).remove()
        return { code: 0 }
      }

      case 'saveTasks': {
        const { groupId, tasks } = payload
        const groupIdStr = String(groupId)
        const clean = {
          todo: tasks.todo || [],
          doing: tasks.doing || [],
          done: tasks.done || [],
          updateTime: db.serverDate()
        }
        const exist = await db.collection('group_tasks').where({ groupId: groupIdStr }).get()
        if (exist.data.length > 0) {
          await db.collection('group_tasks').doc(exist.data[0]._id).update({ data: clean })
        } else {
          await db.collection('group_tasks').add({
            data: { groupId: groupIdStr, ...clean, createTime: db.serverDate() }
          })
        }
        return { code: 0 }
      }

      // ⭐ 组员提交反馈
      case 'addFeedback': {
        const { groupId, reason, content, sender } = payload
        await db.collection('feedbacks').add({
          data: {
            groupId: String(groupId),
            reason,
            content,
            sender,
            senderOpenid: OPENID,
            status: 'pending',
            createBy: OPENID,
            createTime: db.serverDate()
          }
        })
        return { code: 0 }
      }

      // ⭐ 组长获取反馈列表（也供组员查自己，可选）
      case 'getFeedbacks': {
        const { groupId } = payload
        const res = await db.collection('feedbacks')
          .where({ groupId: String(groupId) })
          .orderBy('createTime', 'desc')
          .get()
        return { code: 0, data: res.data || [] }
      }

      // ⭐ 组长标记反馈已处理
      case 'markFeedbackDone': {
        const { feedbackId } = payload
        await db.collection('feedbacks').doc(String(feedbackId)).update({
          data: { status: 'done', updateTime: db.serverDate() }
        })
        return { code: 0 }
      }

      default:
        return { code: -1, msg: '未知 action' }
    }
  } catch (e) {
    console.error(e)
    return { code: -1, msg: e.message }
  }
}