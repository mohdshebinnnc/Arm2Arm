const mongoose = require("mongoose");
const { type } = require("os");
const { default: BloodTypeEnums } = require("../enums/blood");
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    requested_type:{
      type: String,
      required: true,
      enum: ["Donor", "Blood-Banks","Hospital","Recipient"]
    },
    age: {
      type: Number,
      min: 18,
      max: 65,
      required: true,
    },
    location:{
      type: String,
      required:true
    },
    weight: {
      type: Number,
      min: 45,
      required: true,
    },
    bloodType: {
      type: String,
      required: true,
      enum: BloodTypeEnums,
    },
    contactNumber: {
      type: String,
      required: true,
      minlength: 10
    },
    password: {
      type: String,
      select: false,
    },
    // Clerk user id of the account that owns this profile (set when the
    // profile is created or linked from a signed-in Clerk session).
    clerkId: {
      type: String,
    },
    // Hospital / Blood-Banks accounts only get those permissions once an admin
    // approves them (npm run approve-org). Never settable through the API.
    orgApproved: {
      type: Boolean,
      default: false,
    },

    
    // bloodRequests: [{
    //   type: mongoose.Schema.Types.ObjectId,
    //   ref: "Blood-Requests",
    // }]
    
  },
  { timestamps: true }
);

const User = mongoose.model("User-Blood", userSchema);
module.exports = {
  User,
};
