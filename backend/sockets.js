const { Server } = require('socket.io');

module.exports = function initSockets(server, app) {
  const io = new Server(server, { cors: { origin: '*' }});
  app.set('io', io);

  io.on('connection', socket => {
    console.log('socket connected', socket.id);
    socket.on('disconnect', () => console.log('socket disconnected', socket.id));
    socket.on('chat:message', (msg) => {
      io.emit('chat:message', msg);
    });
  });

  return io;
};
