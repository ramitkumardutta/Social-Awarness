let io;

function setSocketServer(server) {
  io = server;
  return io;
}

function getSocketServer() {
  if (!io) {
    throw new Error('Socket server has not been initialized');
  }
  return io;
}

function emitNotification(event, payload) {
  if (!io) return;
  io.emit(event, payload);
}

module.exports = {
  setSocketServer,
  getSocketServer,
  emitNotification,
};
