// const mongoose = require("mongoose");
// const bcrypt = require("bcryptjs");

// const UserSchema = new mongoose.Schema(
//   {
//     spotifyId: {
//       type: String,
//       unique: true,
//       sparse: true,
//       default: null,
//     },
//     name: { type: String, required: true },
//     email: { type: String, unique: true },
//     password: { type: String, required: true },
//     likedSongs: [{ type: String, ref: "Track" }],
//     playlists: [{ type: mongoose.Schema.Types.ObjectId, ref: "Playlist" }],
//     spotifyAccessToken: { type: String, unique: true, sparse: true, default: null },
//     spotifyRefreshToken: { type: String, unique: true, sparse: true, default: null },
//     spotifyTokenExpiresAt: { type: Date },
//   },
//   { timestamps: true }
// );

// // Hash password before saving user
// UserSchema.pre("save", async function (next) {
//   if (!this.isModified("password")) return next();
//   this.password = await bcrypt.hash(this.password, 10);
//   next();
// });

// // Method to compare passwords
// UserSchema.methods.matchPassword = async function (enteredPassword) {
//   return await bcrypt.compare(enteredPassword, this.password);
// };

// module.exports = mongoose.model("User", UserSchema);

//------------------------------------------------------------

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const UserSchema = new mongoose.Schema(
  {
    // 🔥 AUTH TYPE
    provider: {
      type: String,
      enum: ["local", "spotify"],
      default: "local",
    },

    // 🔥 SPOTIFY USER ID (ONLY UNIQUE FIELD FROM SPOTIFY)
    spotifyId: {
      type: String,
      unique: true,
      sparse: true,
      default: null,
    },

    // 🔥 BASIC INFO
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      unique: true,
      sparse: true, // allows null for spotify users
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      minlength: 6,
      select: false, // security: don’t return password by default
    },

    // 🔥 MUSIC FEATURES
    likedSongs: [{ type: String, ref: "Track" }],
    playlists: [{ type: mongoose.Schema.Types.ObjectId, ref: "Playlist" }],

    // 🔥 SPOTIFY TOKENS (NOT UNIQUE!)
    spotifyAccessToken: {
      type: String,
      default: null,
    },

    spotifyRefreshToken: {
      type: String,
      default: null,
    },

    spotifyTokenExpiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

// 🔐 HASH PASSWORD (ONLY FOR LOCAL USERS)
UserSchema.pre("save", async function (next) {
  if (this.provider !== "local") return next();

  if (!this.isModified("password")) return next();

  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// 🔐 PASSWORD CHECK
UserSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.password) return false;
  return await bcrypt.compare(enteredPassword, this.password);
};

// ⚡ CLEAN JSON RESPONSE (REMOVE SENSITIVE DATA)
UserSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.spotifyAccessToken;
  delete obj.spotifyRefreshToken;
  return obj;
};

module.exports = mongoose.model("User", UserSchema);
