const mongoose = require('mongoose');
const env = require('../configs/env');
const User = require('../models/user.model');

async function makeAdmin() {
  const email = process.argv[2];

  if (!email) {
    console.error('Usage: node src/scripts/makeAdmin.js user@example.com');
    process.exit(1);
  }

  await mongoose.connect(env.mongoUri);

  const user = await User.findOneAndUpdate(
    { email: email.toLowerCase() },
    { role: 'admin' },
    { new: true }
  );

  if (user) {
    console.log(`${user.username} is now an admin`);
  } else {
    console.error('No user found with that email');
    process.exitCode = 1;
  }

  await mongoose.disconnect();
}

makeAdmin().catch((error) => {
  console.error(error.message);
  process.exit(1);
});