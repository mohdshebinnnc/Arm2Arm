// Fills a NON-production database with realistic sample data for local
// development and demos (camp dates are always in the future).
//   npm run seed:demo            add sample data to empty collections
//   npm run seed:demo -- --reset  remove previous sample data first
// Refuses to run against the production database.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });
const mongoose = require("mongoose");
const { User } = require("../models/user");
const { BloodRequest } = require("../models/bloodRequestSchema");
const { DonationCamps } = require("../models/camps");
const { FindBlood } = require("../models/findBlood");

const PRODUCTION_DB_NAME = process.env.PRODUCTION_DB_NAME || "ARM2ARM";
const SEED = "demo-seed"; // marks sample records so --reset only removes those
const days = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

const users = [
    { name: "Rahul Menon", email: "rahul.demo@example.com", requested_type: "Donor", age: 29, weight: 72, bloodType: "O-", contactNumber: "9000000101", location: "Kochi" },
    { name: "Aisha Rahman", email: "aisha.demo@example.com", requested_type: "Donor", age: 34, weight: 58, bloodType: "B+", contactNumber: "9000000102", location: "Kozhikode" },
    { name: "Vishnu Prasad", email: "vishnu.demo@example.com", requested_type: "Donor", age: 41, weight: 80, bloodType: "A+", contactNumber: "9000000103", location: "Thrissur" },
    { name: "IMA Blood Bank", email: "imabank.demo@example.com", requested_type: "Blood-Banks", orgApproved: true, age: 30, weight: 60, bloodType: "AB+", contactNumber: "9000000104", location: "Thiruvananthapuram" },
];
const listings = [
    { requested_type: "Donor", name: "Fathima N", contactNumber: 9000000201, bloodType: "O+", location: "Malappuram" },
    { requested_type: "Donor", name: "Arjun K", contactNumber: 9000000202, bloodType: "AB-", location: "Kannur" },
    { requested_type: "Blood-Banks", name: "Govt Medical College Blood Bank", contactNumber: 9000000203, bloodType: "O-", location: "Kozhikode" },
    { requested_type: "Blood-Banks", name: "Lakeshore Blood Centre", contactNumber: 9000000204, bloodType: "A-", location: "Kochi" },
];
const requests = [
    { requested_type: "Hospital", name: "Aster Medcity", contactNumber: 9000000301, bloodType: "O-", location: "Kochi", units: 3, status: "Critical" },
    { requested_type: "Hospital", name: "Baby Memorial Hospital", contactNumber: 9000000302, bloodType: "B+", location: "Kozhikode", units: 2, status: "High" },
    { requested_type: "Hospital", name: "Jubilee Mission", contactNumber: 9000000303, bloodType: "A+", location: "Thrissur", units: 1, status: "Medium" },
    { requested_type: "Recipient", name: "Anu Joseph", contactNumber: 9000000304, bloodType: "AB+", location: "Kottayam", units: 2, status: "Critical" },
    { requested_type: "Recipient", name: "Mohammed Ali", contactNumber: 9000000305, bloodType: "O+", location: "Kannur", units: 1, status: "Low" },
];
const camps = [
    { requested_type: "NGO", name: "Winter Blood Drive", organization: "Red Cross Kerala", startDate: days(5), endDate: days(6), startTime: "09:00", endTime: "17:00", location: "Kochi", contactNumber: 9000000401 },
    { requested_type: "Educational Institution", name: "Campus Donation Day", organization: "NSS Unit, CET", startDate: days(12), endDate: days(12), startTime: "10:00", endTime: "15:00", location: "Thiruvananthapuram", contactNumber: 9000000402 },
    { requested_type: "Hospital", name: "World Health Day Camp", organization: "Aster Medcity", startDate: days(25), endDate: days(26), startTime: "08:30", endTime: "16:30", location: "Kochi", contactNumber: 9000000403 },
];

(async () => {
    await mongoose.connect(process.env.mongoURL);
    const { host, name } = mongoose.connection;
    console.log(`Database: ${host} / ${name}`);
    if (name === PRODUCTION_DB_NAME) {
        console.error(`Refusing to seed the production database (${name}). Point mongoURL at a separate database first.`);
        await mongoose.disconnect();
        process.exit(1);
    }

    if (process.argv.includes("--reset")) {
        await Promise.all([
            User.deleteMany({ email: { $in: users.map((u) => u.email) } }),
            FindBlood.deleteMany({ contactNumber: { $in: listings.map((l) => l.contactNumber) } }),
            BloodRequest.deleteMany({ createdBy: SEED }),
            DonationCamps.deleteMany({ createdBy: SEED }),
        ]);
        console.log("Removed previous sample data.");
    }

    const insertIfEmpty = async (Model, docs, label) => {
        if (await Model.estimatedDocumentCount()) return console.log(`${label}: already has data, skipped (use --reset to replace sample data)`);
        await Model.insertMany(docs);
        console.log(`${label}: added ${docs.length}`);
    };
    // Users: add any sample profile that is missing (keeps your own profile intact)
    const existing = new Set((await User.find({ email: { $in: users.map((u) => u.email) } }, "email")).map((u) => u.email));
    const missing = users.filter((u) => !existing.has(u.email));
    if (missing.length) await User.insertMany(missing);
    console.log(`Users: added ${missing.length}`);
    await insertIfEmpty(FindBlood, listings, "Donor / blood bank listings");
    await insertIfEmpty(BloodRequest, requests.map((r) => ({ ...r, createdBy: SEED })), "Blood requests");
    await insertIfEmpty(DonationCamps, camps.map((c) => ({ ...c, createdBy: SEED })), "Donation camps");
    await mongoose.disconnect();
})().catch(async (error) => {
    console.error(error.message);
    await mongoose.disconnect();
    process.exit(1);
});
