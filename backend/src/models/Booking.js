import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

const bookingSchema = new Schema({
  user: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  event: {
    type: Schema.Types.ObjectId,
    ref: "Event",
    required: true,
    index: true,
  },
  tickets: {
    type: Number,
    required: true,
    min: 1,
    validate: {
      validator: (value) => Number.isInteger(value),
      message: "Ticket quantity must be a whole number.",
    },
  },
  totalPrice: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isFinite,
      message: "Total price must be a finite number.",
    },
  },
  ticketPriceAtBooking: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: Number.isFinite,
      message: "Booking-time ticket price must be a finite number.",
    },
  },
  bookingDate: {
    type: Date,
    required: true,
    default: Date.now,
  },
  status: {
    type: String,
    enum: ["confirmed", "cancelled"],
    required: true,
    default: "confirmed",
  },
}, { timestamps: true });

bookingSchema.index({ user: 1, bookingDate: -1 });
bookingSchema.index({ event: 1, status: 1 });

const Booking = models.Booking ?? model("Booking", bookingSchema);
export default Booking;

