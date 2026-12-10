import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

const eventSchema = new Schema({
  eventCode: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
    minlength: 1,
    maxlength: 40,
  },
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 160,
  },
  venue: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 200,
  },
  category: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
    maxlength: 80,
  },
  date: {
    type: Date,
    required: true,
    validate: {
      validator: (value) => Number.isFinite(value.getTime()),
      message: "Event date must be a valid date and time.",
    },
  },
  ticketPrice: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isFinite,
      message: "Ticket price must be a finite number.",
    },
  },
  totalSeats: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: isNonNegativeInteger,
      message: "Total seats must be a non-negative whole number.",
    },
  },
  availableSeats: {
    type: Number,
    required: true,
    min: 0,
    validate: [
      {
        validator: isNonNegativeInteger,
        message: "Available seats must be a non-negative whole number.",
      },
      {
        validator(value) {
          return Number.isInteger(this.totalSeats) && value <= this.totalSeats;
        },
        message: "Available seats cannot exceed total seats.",
      },
    ],
  },
}, { timestamps: true });

eventSchema.index({ date: 1 });
eventSchema.index({ category: 1, date: 1 });
eventSchema.index({ ticketPrice: 1 });
eventSchema.index({ name: "text", venue: "text", category: "text" });

const Event = models.Event ?? model("Event", eventSchema);
export default Event;

