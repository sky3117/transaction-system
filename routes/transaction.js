const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const Transaction = require("../models/Transaction");

const router = express.Router();

// Create user
router.post("/create-user", async (req, res) => {
  const user = new User(req.body);
  await user.save();
  res.json(user);
});

// Transfer with transaction
router.post("/transfer", async (req, res) => {
  const { fromId, toId, amount } = req.body;

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const sender = await User.findById(fromId).session(session);
    const receiver = await User.findById(toId).session(session);

    if (!sender || !receiver) {
      throw new Error("User not found");
    }

    if (sender.balance < amount) {
      throw new Error("Insufficient balance");
    }

    // Deduct money
    sender.balance -= amount;
    await sender.save({ session });

    // Add money
    receiver.balance += amount;
    await receiver.save({ session });

    // Log success
    await Transaction.create([{
      from: fromId,
      to: toId,
      amount,
      status: "SUCCESS"
    }], { session });

    // Commit transaction
    await session.commitTransaction();
    session.endSession();

    res.json({ message: "Transaction successful" });

  } catch (err) {
    // Rollback
    await session.abortTransaction();
    session.endSession();

    // Log failure
    await Transaction.create({
      from: fromId,
      to: toId,
      amount,
      status: "FAILED"
    });

    res.status(400).json({ message: err.message });
  }
});

module.exports = router;
