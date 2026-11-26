import { Server } from 'socket.io';
import { verifyAccessToken } from '../utils/tokens.js';
import logger from '../utils/logger.js';

let io = null;

export const initSocket = (httpServer, corsOptions) => {
  io = new Server(httpServer, {
    cors: corsOptions,
    transports: ['websocket', 'polling']
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (token) {
      const decoded = verifyAccessToken(token);
      if (decoded) {
        socket.user = decoded;
      }
    }
    next();
  });

  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id}${socket.user ? ` (User: ${socket.user.id || socket.user.volunteerId}, Role: ${socket.user.role})` : ''}`);

    if (socket.user?.id) {
      socket.join(`user:${socket.user.id}`);
    }
    if (socket.user?.volunteerId) {
      socket.join(`volunteer:${socket.user.volunteerId}`);
    }
    if (socket.user?.role === 'admin' || socket.user?.role === 'super_admin') {
      socket.join('admin');
    }

    socket.on('authenticate', (token) => {
      try {
        const decoded = verifyAccessToken(token);
        if (decoded) {
          socket.user = decoded;
          if (decoded.id) socket.join(`user:${decoded.id}`);
          if (decoded.volunteerId) socket.join(`volunteer:${decoded.volunteerId}`);
          if (decoded.role === 'admin' || decoded.role === 'super_admin') {
            socket.join('admin');
          }
          logger.info(`Socket ${socket.id} authenticated as ${decoded.email} (${decoded.role})`);
        }
      } catch (e) {
        logger.warn(`Socket authentication error: ${e.message}`);
      }
    });

    socket.on('subscribe:hub', (hubId) => {
      if (hubId) {
        const room = `hub:${hubId.toUpperCase()}`;
        socket.join(room);
        logger.info(`Socket ${socket.id} subscribed to ${room}`);
      }
    });

    socket.on('unsubscribe:hub', (hubId) => {
      if (hubId) {
        const room = `hub:${hubId.toUpperCase()}`;
        socket.leave(room);
        logger.info(`Socket ${socket.id} unsubscribed from ${room}`);
      }
    });

    socket.on('disconnect', () => {
      logger.info(`Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    logger.warn('Socket.IO not initialized yet');
  }
  return io;
};

/**
 * Socket notification helpers
 */
export const emitInventoryUpdated = (payload) => {
  if (!io || !payload) return;
  // Inventory broadcast carries strictly non-personal operational data
  const sanitized = {
    hubId: payload.hubId ? payload.hubId.toUpperCase() : undefined,
    batchId: payload.batchId,
    category: payload.category,
    qtyAvailable: payload.qtyAvailable
  };
  io.emit('inventory:updated', sanitized);
  if (sanitized.hubId) {
    io.to(`hub:${sanitized.hubId}`).emit('hub:inventory:updated', sanitized);
  }
};

export const emitNotification = (userIdOrVolunteerId, notification) => {
  if (!io || !userIdOrVolunteerId) return;
  io.to(`user:${userIdOrVolunteerId}`).to(`volunteer:${userIdOrVolunteerId}`).emit('notification:new', notification);
};

export const emitActivity = (activity) => {
  if (!io || !activity) return;
  // Route activity strictly:
  // 1. To administrative oversight room ('admin')
  io.to('admin').emit('activity:new', activity);

  // 2. To the specific volunteer's personal private room (no global broadcast)
  const targetUser = activity.userId?.toString();
  const targetVolunteer = activity.volunteerId?.toString();
  if (targetUser) {
    io.to(`user:${targetUser}`).emit('activity:new', activity);
  }
  if (targetVolunteer && targetVolunteer !== targetUser) {
    io.to(`volunteer:${targetVolunteer}`).emit('activity:new', activity);
  }
};

export const emitReservationUpdated = (userIdOrVolunteerId, reservation) => {
  if (!io) return;
  io.to(`user:${userIdOrVolunteerId}`).to(`volunteer:${userIdOrVolunteerId}`).emit('reservation:updated', reservation);
};

export default {
  initSocket,
  getIO,
  emitInventoryUpdated,
  emitNotification,
  emitActivity,
  emitReservationUpdated
};

