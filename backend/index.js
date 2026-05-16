const http = require('http');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { connect } = require('./db');
const { setSocketServer } = require('./services/socketService');
const authRoutes = require('./routes/authRoutes');
const issueRoutes = require('./routes/issueRoutes');
const contractorRoutes = require('./routes/contractorRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const { limiter } = require('./middleware/rateLimiter');
const { errorHandler } = require('./middleware/errorMiddleware');
const { startPriorityCron } = require('./jobs/priorityJob');

const app = express();
const server = http.createServer(app);
const { Server } = require('socket.io');

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

setSocketServer(io);

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(limiter);

app.use('/api/auth', authRoutes);
app.use('/api/issues', issueRoutes);
app.use('/api/contractors', contractorRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/notifications', notificationRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const start = async () => {
  try {
    await connect();
    server.listen(PORT, () => {
      console.log(`🚀 CivicOS API listening on port ${PORT}`);
      if (process.env.NODE_ENV !== 'test') {
        startPriorityCron();
      }
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

start();
