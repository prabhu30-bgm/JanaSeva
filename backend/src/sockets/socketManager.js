import { Server } from 'socket.io';
import { verifyAccessToken } from '../utils/tokens.js';
import User from '../models/User.js';
import logger from '../utils/logger.js';

let io = null;

export const initSocket = (httpServer, corsOptions) => {
  io = new Server(httpServer, {
    cors: corsOptions,
    transports: ['websocket', 'polling']
  });

  // Strict authentication middleware: reject unauthenticated socket connections
  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization;
      const headerToken =
        authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
      const token = socket.handshake.auth?.token || headerToken;

      if (!token) {
        return next(new Error('Authentication required for real-time connection.'));
      }

      const decoded = verifyAccessToken(token);
      if (!decoded || !decoded.id) {
        return next(new Error('Invalid or expired authentication token.'));
      }

      const user = await User.findById(decoded.id).select('_id email role volunteerId status');
      if (!user || user.status === 'suspended') {
        return next(new Error('Account unavailable or suspended.'));
      }

      socket.user = {
        id: user._id.toString(),
        email: user.email,
        role: user.role,
        volunteerId: user.volunteerId
      };
      next();
    } catch (err) {
      return next(new Error('Socket authentication failed.'));
    }
  });

  io.on('connection', (socket) => {
    logger.info(
      `Socket connected: ${socket.id} (User: ${socket.user.id || socket.user.volunteerId}, Role: ${socket.user.role})`
    );

    if (socket.user?.id) {
      socket.join(`user:${socket.user.id}`);
    }
    if (socket.user?.volunteerId) {
      socket.join(`volunteer:${socket.user.volunteerId}`);
    }
    if (socket.user?.role === 'admin' || socket.user?.role === 'super_admin') {
      socket.join('admin');
    }

    // Re-authenticate (e.g. token refresh) — must remain the same authenticated principal
    socket.on('authenticate', (token) => {
      try {
        if (!token) return;
        const decoded = verifyAccessToken(token);
        if (decoded && decoded.id && decoded.id === socket.user?.id) {
          logger.info(`Socket ${socket.id} refreshed auth for ${socket.user.email}`);
        }
      } catch (e) {
        logger.warn(`Socket authentication refresh error: ${e.message}`);
      }
    });

    socket.on('subscribe:hub', (hubId) => {
      if (!socket.user || !hubId || typeof hubId !== 'string') {
        return;
      }
      const room = `hub:${hubId.toUpperCase().trim()}`;
      socket.join(room);
      logger.info(`Socket ${socket.id} subscribed to ${room}`);
    });

    socket.on('unsubscribe:hub', (hubId) => {
      if (!socket.user || !hubId || typeof hubId !== 'string') {
        return;
      }
      const room = `hub:${hubId.toUpperCase().trim()}`;
      socket.leave(room);
      logger.info(`Socket ${socket.id} unsubscribed from ${room}`);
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
  io.to('admin').emit('activity:new', activity);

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
