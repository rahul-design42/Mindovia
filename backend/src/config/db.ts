import mongoose from "mongoose";
import { config } from "./env";

export const connectDB = async () => {
  try {
    await mongoose.connect(config.MONGO_URI)
    console.log("DB connected successfully!!");
  } catch (error) {
    console.error('Database connection failed', error);
    process.exit(1);
  }
};
