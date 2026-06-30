require('dotenv').config();
const app = require('./app');
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

// 🟢 NEW: Import the database pool so we can update user status
const pool = require('./src/config/db'); 

// Import background workers, cron jobs, and high-speed cache
require('./src/queues/assignmentWorker'); 
const startCronJobs = require('./src/utils/cronJobs'); 
const redisClient = require('./src/config/redisClient'); 

const PORT = process.env.PORT || 5000;

// 1. Wrap Express in Node's HTTP server
const server = http.createServer(app);

// 2. Initialize Socket.io with CORS for your frontend
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173", 
    methods: ["GET", "POST"]
  }
});

// Attach io to the Express app so controllers can use it
app.set('io', io);

// ==========================================
// 3. SOCKET.IO JWT AUTHENTICATION MIDDLEWARE
// ==========================================
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) {
    return next(new Error("Authentication error: No token provided"));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = decoded; 
    next();
  } catch (err) {
    next(new Error("Authentication error: Invalid or expired token"));
  }
});

// ==========================================
// 4. SOCKET CONNECTION & REDIS LOGIC
// ==========================================
io.on('connection', (socket) => {
  console.log(`🟢 [Socket.io] User Connected: ${socket.user.role} (ID: ${socket.user.id})`);

  socket.join(`user_${socket.user.id}`);
  
  if (socket.user.role === 'ngo') {
    socket.join('ngo_fleet_watch'); 
    console.log(`👁️ NGO ${socket.user.id} joined the watch tower.`);
  }

  // ==========================================
  // PHASE 5 PERSISTENCE: Bootstrap on Join
  // ==========================================
  socket.on('join-mission', async (donationId) => {
    // This allows the Donor dashboard to isolate the specific volunteer tracking them
    socket.join(`mission_${donationId}`);
    console.log(`🔒 User ${socket.user.id} (${socket.user.role}) is tracking Mission #${donationId}`);

    // CHECK CACHE: If a location was saved, send it to the joining donor immediately
    try {
      const lastKnown = await redisClient.hGet('mission_locations', donationId.toString());
      if (lastKnown) {
        const coords = JSON.parse(lastKnown);
        socket.emit('mission_truck_moved', coords); // Replay last known position
        console.log(`📦 Replayed cached GPS for Mission #${donationId} to Donor`);
      }
    } catch (err) {
      console.error("Redis retrieval error:", err.message);
    }
  });

  // The High-Speed Data Intake for Volunteers
  socket.on('volunteer_location_update', async (data) => {
    if (socket.user.role !== 'volunteer') return;

    // 1. Broadcast globally for NGO "Fleet View" (Phase 3)
    io.to('ngo_fleet_watch').emit('fleet_location_updated', {
      volunteer_id: socket.user.id,
      lat: data.lat,
      lon: data.lon
    });

    // ==========================================
    // 2. PHASE 5 FIX: Broadcast to the specific Mission Room + Persist
    // ==========================================
    if (data.activeDonationId) {
      const payload = { lat: data.lat, lon: data.lon };
      
      io.to(`mission_${data.activeDonationId}`).emit('mission_truck_moved', payload);

      // Save this GPS specifically for this mission to handle donor refreshes
      try {
        await redisClient.hSet('mission_locations', data.activeDonationId.toString(), JSON.stringify(payload));
      } catch (err) {
        console.error("Redis mission save failed:", err.message);
      }
    }
    
    // Log movement in backend terminal
    console.log(`📍 Broadcasted Volunteer ${socket.user.id} movement (Mission: ${data.activeDonationId || 'None'})`);

    try {
      await redisClient.hSet(
        'fleet_locations', 
        socket.user.id.toString(), 
        JSON.stringify({ lat: data.lat, lon: data.lon, timestamp: Date.now() })
      );
    } catch (err) {
      console.error("Redis write failed (but broadcast succeeded):", err.message);
    }
  });

  // 🟢 THE PERMANENT OFFLINE FIX
  socket.on('disconnect', async () => {
    console.log(`🔴 [Socket.io] User Disconnected: (ID: ${socket.user.id})`);

    if (socket.user.role === 'volunteer') {
      try {
        await pool.query(
          `UPDATE users SET is_available = false WHERE id = $1`,
          [socket.user.id]
        );
        console.log(`✅ Volunteer ${socket.user.id} marked offline in DB (Connection dropped)`);
      } catch (err) {
        console.error("Failed to mark volunteer offline:", err.message);
      }
    }
  });
});

// 5. Initialize Background Jobs
startCronJobs();

// 6. Start the Server
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = { io };