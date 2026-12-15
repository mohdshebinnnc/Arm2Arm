const express=require("express")
const {FindBlood}=require("../models/findBlood")
const { authenticate, optionalAuth, authorizeRoles } = require("../middleware/authentication")

const findBloodRouter=express.Router()


findBloodRouter.get("/", optionalAuth, async(req,res)=>{
    try {
        const datas=await FindBlood.find().sort({ createdAt: -1 }).lean()
        // Individual donors' phone numbers are only shown to signed-in users
        if (!req.user) datas.forEach((d) => { if (d.requested_type === "Donor") delete d.contactNumber })
        res.send({ "message": "Successfully retrieved the data from the database", data:datas});
    } catch (error) {
        console.error(error); 
        res.status(500).send({ message:"Failed to retrieve the data" })
    }
})


findBloodRouter.post("/", authenticate, authorizeRoles("Donor", "Blood-Banks"), async(req,res)=>{
    try {
        const findBloodData=req.body
        const requiredFields=["requested_type","name","contactNumber","bloodType","location"]
        const missingFields=requiredFields.filter(field=>!findBloodData[field])

        if(missingFields.length>0){
            return res.status(400).json({ error: `Missing required fields: ${missingFields.join(", ")}` });
        }

        const newFind=new FindBlood({...findBloodData})
        await newFind.save()
        res.status(201).json({newFind})
    } catch (error) {
        console.error(error); 
        res.status(500).send({ message:"Failed to retrieve the data" })
    }
})



module.exports={findBloodRouter}