// The server only relays public keys and ciphertext. It never sees plaintext or private keys.
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 8e6 }); // ~8 MB (encrypted files)
app.use(express.static('public'));

const users = {}; // socket.id -> { name, pub, room }

io.on('connection', (s) => {
  s.on('join', ({ room, name, pub }) => {
    users[s.id] = { name, pub, room };
    s.join(room);
    const peers = Object.entries(users)
      .filter(([id, u]) => u.room === room && id !== s.id)
      .map(([id, u]) => ({ id, name: u.name, pub: u.pub }));
    s.emit('peers', peers);
    s.to(room).emit('peer-joined', { id: s.id, name, pub });
  });

  s.on('msg', ({ to, payload }) => {
    console.log('[SERVER SEES]', JSON.stringify(payload).slice(0, 90) + '...');
    io.to(to).emit('msg', { from: s.id, payload });
  });

  s.on('disconnect', () => {
    const u = users[s.id];
    if (u) s.to(u.room).emit('peer-left', s.id);
    delete users[s.id];
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('CipherChat running on port ' + PORT));
