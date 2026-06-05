import express from "express";
import path from "path";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";

interface PlayerState {
  id: string;
  name: string;
  roomId: string | null;
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  hp: number;
  weapon: string;
  isDead: boolean;
}

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  const PORT = 3000;

  // Active online players
  // Key: socket.id
  const players = new Map<string, PlayerState>();

  // API router check
  app.get("/api/health", (req, res) => {
    res.json({ status: "healthy", playersOnline: players.size });
  });

  io.on("connection", (socket) => {
    console.log(`Socket connected: ${socket.id}`);
    
    // Add player to registry
    players.set(socket.id, {
      id: socket.id,
      name: `Soldier_${socket.id.substring(0, 4)}`,
      roomId: null,
      x: 0,
      y: 1.7,
      z: 0,
      rx: 0,
      ry: 0,
      hp: 100,
      weapon: "AR",
      isDead: false
    });

    // Notify all about online registry change
    sendOnlinePlayersList();

    // Set username
    socket.on("set-username", (name: string) => {
      const p = players.get(socket.id);
      if (p) {
        p.name = name || `Soldier_${socket.id.substring(0, 4)}`;
        console.log(`Socket ${socket.id} named itself: ${p.name}`);
        sendOnlinePlayersList();
      }
    });

    // Send duel invite
    socket.on("send-duel", (payload: { to: string; from: string }) => {
      const sender = players.get(socket.id);
      if (!sender) return;

      // Find player by name (case insensitive) or by Socket ID
      let targetSocketId: string | null = null;
      for (const [sid, p] of players.entries()) {
        if (sid !== socket.id && (p.name.toLowerCase() === payload.to.toLowerCase() || p.id === payload.to)) {
          targetSocketId = sid;
          break;
        }
      }

      if (targetSocketId) {
        io.to(targetSocketId).emit("duel-invite", {
          from: sender.name,
          fromId: socket.id
        });
        console.log(`Duel challenge from ${sender.name} (${socket.id}) to ${payload.to} (${targetSocketId})`);
      } else {
        socket.emit("duel-error", `Player "${payload.to}" not found or offline.`);
      }
    });

    // Handle duel response
    socket.on("duel-response", (payload: { fromId: string; accepted: boolean }) => {
      const targetId = payload.fromId;
      const responder = players.get(socket.id);
      const challenger = players.get(targetId);

      if (!responder || !challenger) {
        socket.emit("duel-error", "Your opponent disconnected.");
        return;
      }

      if (payload.accepted) {
        // Create custom direct match room
        const roomId = `room_${challenger.id}_${responder.id}`;
        
        challenger.roomId = roomId;
        responder.roomId = roomId;
        challenger.hp = 100;
        responder.hp = 100;
        challenger.isDead = false;
        responder.isDead = false;

        socket.join(roomId);
        const challengerSocket = io.sockets.sockets.get(challenger.id);
        if (challengerSocket) {
          challengerSocket.join(roomId);
        }

        // Send start-duel event with coordinates and side allocations
        // Player 1 at (-25, 1.7, 0), Player 2 at (25, 1.7, 0)
        io.to(challenger.id).emit("start-duel", {
          role: "challenger",
          opponentName: responder.name,
          opponentId: responder.id,
          roomId,
          spawnX: -25,
          spawnZ: 0
        });

        io.to(responder.id).emit("start-duel", {
          role: "responder",
          opponentName: challenger.name,
          opponentId: challenger.id,
          roomId,
          spawnX: 25,
          spawnZ: 0
        });

        console.log(`Started 1v1 match in room: ${roomId}`);
      } else {
        io.to(targetId).emit("duel-declined", {
          by: responder.name
        });
      }
    });

    // Real-time synchronization
    socket.on("player-update", (data: { x: number; y: number; z: number; rx: number; ry: number; hp: number; weapon: string }) => {
      const p = players.get(socket.id);
      if (!p || !p.roomId) return;

      p.x = data.x;
      p.y = data.y;
      p.z = data.z;
      p.rx = data.rx;
      p.ry = data.ry;
      p.hp = data.hp;
      p.weapon = data.weapon;

      // Broadcast position to opponent
      socket.to(p.roomId).emit("opponent-update", {
        id: socket.id,
        x: p.x,
        y: p.y,
        z: p.z,
        rx: p.rx,
        ry: p.ry,
        hp: p.hp,
        weapon: p.weapon
      });
    });

    // Real-time shooting events
    socket.on("player-shoot", (data: { tx: number; ty: number; tz: number }) => {
      const p = players.get(socket.id);
      if (!p || !p.roomId) return;

      // Broadcast shot line to opponent for visual rendering
      socket.to(p.roomId).emit("opponent-shoot", {
        id: socket.id,
        tx: data.tx,
        ty: data.ty,
        tz: data.tz
      });
    });

    // Deal damage
    socket.on("hit-opponent", (data: { damage: number }) => {
      const p = players.get(socket.id);
      if (!p || !p.roomId) return;

      // Relay to room that opponent got damaged
      socket.to(p.roomId).emit("take-damage", {
        amount: data.damage
      });
    });

    socket.on("duel-end", () => {
      const p = players.get(socket.id);
      if (p && p.roomId) {
        socket.leave(p.roomId);
        p.roomId = null;
      }
    });

    socket.on("disconnect", () => {
      const p = players.get(socket.id);
      if (p) {
        console.log(`Socket disconnected: ${p.id} (${p.name})`);
        if (p.roomId) {
          // Notify partner before cleaning up
          socket.to(p.roomId).emit("opponent-left");
        }
        players.delete(socket.id);
        sendOnlinePlayersList();
      }
    });

    function sendOnlinePlayersList() {
      const list = Array.from(players.values()).map(pl => ({
        id: pl.id,
        name: pl.name,
        available: pl.roomId === null
      }));
      io.emit("online-players", list);
    }
  });

  // Vite middleware for dev mode
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve production static assets
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server fully synchronized at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
