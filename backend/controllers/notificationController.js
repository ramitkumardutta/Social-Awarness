const { createNotification, listNotifications, markNotificationRead } = require('../models/notificationModel');
const { emitNotification } = require('../services/socketService');

const listNotificationsHandler = async (req, res, next) => {
  try {
    const notifications = await listNotifications(req.user.id);
    res.json({ success: true, notifications });
  } catch (error) {
    next(error);
  }
};

const createNotificationHandler = async (req, res, next) => {
  try {
    const { issueId, type, title, body } = req.body;
    const notification = await createNotification({ userId: req.user.id, issueId, type, title, body });
    emitNotification('notification.created', notification);
    res.status(201).json({ success: true, notification });
  } catch (error) {
    next(error);
  }
};

const markReadHandler = async (req, res, next) => {
  try {
    const notification = await markNotificationRead(req.params.id, req.user.id);
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }
    res.json({ success: true, notification });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  listNotificationsHandler,
  createNotificationHandler,
  markReadHandler,
};
