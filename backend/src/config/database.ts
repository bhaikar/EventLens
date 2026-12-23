import mongoose from "mongoose";

const connection = mongoose.connection;
connection.on("connected", () => console.info("MongoDB connected"));
connection.on("disconnected", () => console.info("MongoDB disconnected"));
connection.on("error", () => console.error("MongoDB connection error"));

export async function connectDatabase(uri: string) {
  await mongoose.connect(uri, {
    dbName: "eventlens",
    serverSelectionTimeoutMS: 6000,
    connectTimeoutMS: 6000,
    heartbeatFrequencyMS: 2000,
  });
}

export async function pingDatabase(): Promise<boolean> {
  if (connection.readyState !== 1 || !connection.db) return false;
  try {
    const reply = await connection.db.command({ ping: 1 }, { timeoutMS: 2000 });
    return reply.ok === 1;
  } catch {
    return false;
  }
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
