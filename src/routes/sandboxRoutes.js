import express from "express";

const router = express.Router();

let seatInventory = {
  A1: { booked: false, bookedBy: [] },
};

router.post("/reset", (req, res) => {
  seatInventory = { A1: { booked: false, bookedBy: [] } };
  res.json({ success: true, seatInventory });
});

router.post("/book", async (req, res) => {
  const { seatNo = "A1", userId = "anon" } = req.body;
  const seat = seatInventory[seatNo];

  if (!seat) {
    return res.status(404).json({ success: false, message: "Seat not found" });
  }

  // Step 1: Read state (vulnerable check-then-act pattern)
  if (seat.booked) {
    return res.status(409).json({ success: false, message: "Seat already booked" });
  }

  // Simulated 25ms database latency where concurrent requests slip through
  await new Promise((resolve) => setTimeout(resolve, 25));

  // Step 2: Write state without row locking
  seat.booked = true;
  seat.bookedBy.push(userId);

  return res.status(200).json({
    success: true,
    message: `Seat ${seatNo} booked!`,
    totalDoubleBookings: seat.bookedBy.length,
  });
});

export default router;