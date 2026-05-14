import { Server } from "socket.io";
import type { Server as HTTPServer } from "node:http";

//attaches socketIO to the same http server
export function initSocketServer(server: HTTPServer) {
  const io = new Server(server, {
    maxHttpBufferSize: 1e7, //increased size
    cors: { origin: "*" },
    transports: ["websocket"],
  });
  const rooms: Record<string, Set<string>> = {};

  function getRoomUsers(roomId: string) {
    return rooms[roomId] ? Array.from(rooms[roomId]) : [];
  }

  io.on("connection", (socket) => {
    console.log(`Client connected: ${socket.id}`);

    socket.on("join_room", (roomId: string, ack?: (response: any) => void) => {
      if (typeof roomId !== "string") {
        return ack?.({ success: false, error: "Invalid roomId" });
      }

      socket.join(roomId); //subscribes socket to given channel
      console.log(socket.rooms);
      if (!rooms[roomId]) rooms[roomId] = new Set();
      rooms[roomId].add(socket.id);

      console.log(`User ${socket.id} joined room: ${roomId}`);
      io.to(roomId).emit("server_message", {
        type: "join",
        userId: socket.id,
        users: getRoomUsers(roomId),
        message: `User ${socket.id} has joined.`,
      });

      //send back to sender
      ack?.({ success: true, roomId, users: getRoomUsers(roomId) });

      socket.on("disconnect", () => {
        rooms[roomId]?.delete(socket.id);
        console.log("room size", rooms[roomId]?.size);
        console.log(`User ${socket.id} left room ${roomId}`);

        io.to(roomId).emit("server_message", {
          type: "leave",
          userId: socket.id,
          users: getRoomUsers(roomId),
          message: `User ${socket.id} has left.`,
        });

        //clean empty rooms
        if (rooms[roomId]?.size === 0) {
          delete rooms[roomId];
        }
      });
    });

    //draw preview
    socket.on("preview", (data) => {
      socket.to(data.roomId).emit("remote-preview", data);
    });
    socket.on("preview_end", (data) => {
      console.log("preview_end");
      socket.to(data.roomId).emit("preview_end", data);
    });
    //UPDATES
    socket.on("update:background_style", (data) => {
      console.log("update:background_style");
      socket.to(data.roomId).emit("update:background_style", data);
    });
    socket.on("update:delta", (data, callback) => {
      console.log("update:delta");

      if (typeof callback === "function") {
        callback({ status: "ok" });
      }
      socket.to(data.roomId).emit("update:delta", data);
      console.log(data.roomId);
    });

    socket.on("update:color", (data) => {
      console.log("update:color");
      socket.to(data.roomId).emit("update:color", data);
    });
    socket.on("update:text", (data) => {
      console.log("update:text");
      socket.to(data.roomId).emit("update:text", data);
    });
    socket.on("update:transform", (data) => {
      console.log("update:transform");
      socket.to(data.roomId).emit("update:transform", data);
    });
    socket.on("update:ormap", (data, callback) => {
      console.log("update:ormap");

      if (typeof callback === "function") {
        callback({ status: "ok" });
      }
      socket.to(data.roomId).emit("update:ormap", data);
    });

    //PRESENCE
    socket.on("presence_start", (data) => {
      console.log("presence_start");
      socket.to(data.roomId).emit("presence_start", data);
    });
    socket.on("presence_end", (data) => {
      console.log("presence_end");
      socket.to(data.roomId).emit("presence_end", data);
    });

    //sync
    socket.on("sync:full_request", (data) => {
      console.log("sync:full_request");
      data.returnSocketId = socket.id; //add socketID
      socket.to(data.roomId).emit("sync:full_request", data);
    });

    socket.on("sync:full_response", (data) => {
      console.log("sync:full_response");
      //send only to targetID
      // const targetId = data.targetSocketId;
      // socket.to(targetId).emit("catchup", data);
      socket.to(data.roomId).emit("sync:full_response", data);
    });

    socket.on("sync:delta_request", (data) => {
      console.log("sync:delta_request");
      data.returnSocketId = socket.id; //add socketID
      socket.to(data.roomId).emit("sync:delta_request", data);
    });

    socket.on("sync:delta_response", (data) => {
      console.log("sync:delta_response");
      //send only to targetID
      //const targetId = data.targetSocketId;
      //socket.to(targetId).emit("sync:delta_response", data);
      socket.to(data.roomId).emit("sync:delta_response", data);
    });

    socket.on("send_to_room", (data: { roomId: string; message: string }) => {
      if (!data?.roomId || typeof data.message !== "string") return;
      //broadcast to room
      socket.to(data.roomId).emit("server_message", {
        type: "message",
        userId: socket.id,
        message: data.message,
      });
    });
  });

  io.on("disconnect", (socket) => {
    console.log(`Client disconnected: ${socket.id}`);
  });

  return io;
}
