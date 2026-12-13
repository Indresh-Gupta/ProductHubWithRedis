
import { Schema, model, models } from "mongoose";

const userSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true
    },

    passwordHash: {
      type: String,
      required: true
    },

    displayName: {
      type: String,
      required: true
    }
  },
  {
    timestamps: true
  }
);

const User =
  models.User ?? model("User", userSchema);

export default User;
