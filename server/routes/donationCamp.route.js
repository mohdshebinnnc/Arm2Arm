const express=require("express")
const mongoose=require("mongoose")
const {DonationCamps}=require("../models/camps")
const { authenticate, authorizeRoles, ownerIds } = require("../middleware/authentication")

// Fields a camp owner may edit (ownership / ids are never taken from the body)
const EDITABLE_CAMP_FIELDS = ["requested_type", "name", "organization", "startDate", "endDate", "startTime", "endTime", "location", "contactNumber"]

const donationCampRouter=express.Router()

donationCampRouter.post("/", authenticate, authorizeRoles("Hospital", "Blood-Banks"), async(req,res)=>{
    try {
        const campData=req.body
        const requiredFields = ["requested_type", "name","organization", "startDate","endDate","startTime","endTime", "location","contactNumber"]
        const missingFields = requiredFields.filter(field => !campData[field]);
        if (missingFields.length > 0) {
            return res.status(400).json({ error: `Missing required fields: ${missingFields.join(", ")}` });
        }
        const newCamp = new DonationCamps({ ...campData, createdBy: String(req.user.userId) });
        await newCamp.save();
        res.status(201).json(newCamp);
    } catch (error) {
        res.status(400).json({ error: "Failed to create camp", details: error.message });
    }
})

donationCampRouter.get("/",async(req,res)=>{
    try {
        const camps = await DonationCamps.find();
        res.status(200).json({ "message": "Successfully retrieved the data from the database", data:camps});
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Failed to fetch camps" });
    }
})

donationCampRouter.get("/:id",async(req,res)=>{
    try {
        const camp = await DonationCamps.findById(req.params.id);
        if (!camp) {
            return res.status(404).json({ error: "Camp not found" });
        }
        res.status(200).json(camp);
    } catch (error) {
        console.error(error);
        res.status(400).json({ error: "Invalid ID format" });
    }
})

donationCampRouter.put("/:id", authenticate, authorizeRoles("Hospital", "Blood-Banks"), async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ error: "Invalid ID format" });
        }
        const updates = Object.fromEntries(
            EDITABLE_CAMP_FIELDS.filter((field) => req.body[field] !== undefined).map((field) => [field, req.body[field]])
        );
        const updatedCamp = await DonationCamps.findOneAndUpdate(
            { _id: req.params.id, createdBy: { $in: ownerIds(req.user) } },
            updates,
            {new: true,runValidators: true,}
        );
        if (!updatedCamp) {
            return res.status(404).json({ error: "Camp not found" });
        }
        res.status(200).json({ message: "Updated successfully",updatedCamp});
    } catch (error) {
        res.status(400).json({ error: "Failed to update camp", details: error.message });
    }
});

donationCampRouter.delete("/:id", authenticate, authorizeRoles("Hospital", "Blood-Banks"), async (req, res) => {
    try {
        const {id}=req.params
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: "Invalid ID format" });
        }
        const deletedCamp = await DonationCamps.findOneAndDelete({
            _id: id,
            createdBy: { $in: ownerIds(req.user) },
        });
        if (!deletedCamp) {
            return res.status(404).json({ error: "Camp not found" });
        }
        res.status(200).json({ message: "Camp deleted successfully" });
    } catch (error) {
        console.error(error);
        res.status(400).json({ error: "Failed to delete camp" });
    }
});

module.exports={donationCampRouter}