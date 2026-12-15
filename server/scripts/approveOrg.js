// Admin tool: approve (or revoke) a Hospital / Blood-Banks account so it gets
// those permissions. Usage:
//   npm run approve-org -- someone@example.com            approve
//   npm run approve-org -- someone@example.com --revoke   revoke
// Add --production to confirm when the target is the production database.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });
const mongoose = require("mongoose");
const { User } = require("../models/user");

const PRODUCTION_DB_NAME = process.env.PRODUCTION_DB_NAME || "ARM2ARM";

(async () => {
    const args = process.argv.slice(2);
    const email = args.find((a) => !a.startsWith("--"));
    const revoke = args.includes("--revoke");
    if (!email) {
        console.error("Usage: npm run approve-org -- <email> [--revoke] [--production]");
        process.exit(1);
    }

    await mongoose.connect(process.env.mongoURL);
    const { host, name } = mongoose.connection;
    console.log(`Database: ${host} / ${name}`);
    if (name === PRODUCTION_DB_NAME && !args.includes("--production")) {
        console.error("This is the PRODUCTION database. Re-run with --production to confirm.");
        await mongoose.disconnect();
        process.exit(1);
    }

    const user = await User.findOneAndUpdate({ email }, { orgApproved: !revoke }, { new: true });
    if (!user) {
        console.error(`No profile found for ${email}`);
    } else {
        console.log(`${revoke ? "Revoked" : "Approved"}: ${user.name} <${user.email}> role=${user.requested_type} orgApproved=${user.orgApproved}`);
        console.log("The user gets the new permissions after refreshing the page (or signing in again).");
    }
    await mongoose.disconnect();
})().catch(async (error) => {
    console.error(error.message);
    await mongoose.disconnect();
    process.exit(1);
});
