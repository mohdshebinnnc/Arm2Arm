const express=require("express")
const {User}=require("../models/user")
const bcrypt=require("bcrypt")
const jwt=require("jsonwebtoken")
const mongoose=require("mongoose")
const { authenticate, optionalAuth } = require("../middleware/authentication")
const { verifyClerkToken, getVerifiedClerkEmail } = require("../utils/clerk")
const { loginLimiter, accountLimiter } = require("../middleware/rateLimit")

const userRouter=express.Router()

// Fields that are safe to show in the public donor / blood-bank directory.
const PUBLIC_USER_FIELDS = "name requested_type bloodType location contactNumber createdAt"

// Hospital / Blood-Banks accounts need admin approval (see utils/roles.js)
const { isPendingOrg, effectiveRole } = require("../utils/roles")

const signToken = (user) => jwt.sign(
    {
        userId: user._id,
        email: user.email,
        role: effectiveRole(user),
        ...(isPendingOrg(user) ? { pendingRole: user.requested_type } : {}),
        clerkId: user.clerkId,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
)

const sessionUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    bloodType: user.bloodType,
    role: user.requested_type,
    roleApproved: !isPendingOrg(user),
})

const ownProfile = (user) => ({ ...withoutPassword(user), roleApproved: !isPendingOrg(user) })

const withoutPassword = (doc) => {
    const obj = doc.toObject()
    delete obj.password
    return obj
}

const isClientError = (error) =>
    error?.name === "ValidationError" || error?.name === "CastError" || error?.code === 11000


// userRouter.get("/", async (req, res) => {
//     try {
//         const {email}=req.params

//         const users = await User.find({email})

//         if (users.length === 0) {
//             return res.status(404).json({ error: "No users found!" });
//         }

//         res.status(200).json(users);
//     } catch (error) {
//         console.error(error);
//         res.status(500).json({ error: "Server error. Please try again later." });
//     }
// });


// userRouter.post("/register",async(req,res)=>{
//     try {
//         const {name,email,password,bloodType,termsAccepted}=req.body
//         if(!name||!email||!password||!bloodType||!termsAccepted === undefined){
//             return res.status(400).json({error:"All fields are required!!"})
//         }

//         const existingUser=await User.findOne({email})
//         if (existingUser){
//             return res.status(400).json({ error: "Email already in use!" })
//         }
    
//         const hashedPassword=await bcrypt.hash(password,10)
    
//         const newUser=new User({name,email,password:hashedPassword,bloodType,termsAccepted})
//         await newUser.save()
//         res.status(201).json({message:"User regitered successfully!",userId:newUser._id})

//     } catch (error) {
//         console.error(error)
//         res.status(500).json({ error: "Server error. Please try again later." })
//     }
    
// })

userRouter.get("/", optionalAuth, async (req, res) => {
    try {
      if (req.query.email) {
        // A full profile is only returned to its owner (use GET /user/me)
        if (!req.user) return res.status(401).json({ error: "Login Please" });
        if (String(req.query.email).toLowerCase() !== String(req.user.email).toLowerCase()) {
          return res.status(403).json({ error: "You can only view your own profile" });
        }
        const user = await User.findById(req.user.userId);
        if (!user) return res.status(404).json({ error: "User not found" });
        return res.status(200).json(ownProfile(user));
      }

      // Public directory: donors and approved blood banks only. Individual
      // donors' phone numbers are shown to signed-in users only.
      const users = await User.find({
        $or: [{ requested_type: "Donor" }, { requested_type: "Blood-Banks", orgApproved: true }],
      }).select(PUBLIC_USER_FIELDS).lean();
      if (!req.user) users.forEach((u) => { if (u.requested_type === "Donor") delete u.contactNumber; });
      res.status(200).json(users);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server error" });
    }
  });

userRouter.get("/me", authenticate, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId);
        if (!user) return res.status(404).json({ error: "User not found" });
        res.status(200).json(ownProfile(user));
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Server error" });
    }
});

userRouter.post("/ProfileData", accountLimiter, async(req,res)=>{
    try {
        const {name,email,age,location,weight,bloodType,contactNumber,requested_type,password}=req.body
        if(!name||!email||!age||!location||!weight||!bloodType||!contactNumber||!requested_type){
            return res.status(400).json({error:"All fields are required!!"})
        }

        // When the request carries a Clerk session token (signed-in frontend
        // user), link the new profile to that Clerk account.
        let clerkId
        const authHeader = req.headers.authorization || ""
        if (authHeader.startsWith("Bearer ")) {
            try {
                clerkId = (await verifyClerkToken(authHeader.slice(7))).sub
            } catch (error) {
                console.warn("Clerk sign-in rejected:", error.message)
                return res.status(401).json({ error: "Invalid sign-in session. Please sign in again." })
            }
            if (await User.exists({ clerkId })) {
                return res.status(400).json({ error: "A profile already exists for this account" })
            }
            const verifiedEmail = await getVerifiedClerkEmail(clerkId)
            if (verifiedEmail && verifiedEmail.toLowerCase() !== String(email).toLowerCase()) {
                return res.status(400).json({ error: "Profile email must match your sign-in email" })
            }
        }

        const existingUser=await User.findOne({email})
        if (existingUser){
            return res.status(400).json({ error: "Email already in use!" })
        }

        // orgApproved is never taken from the request: new org accounts start unapproved
        const userFields={name,email,age,location,weight,bloodType,contactNumber,requested_type}
        if (password) {
            userFields.password = await bcrypt.hash(password, 10);
        }
        if (clerkId) userFields.clerkId = clerkId

        const newUser=new User(userFields)
        await newUser.save()
        res.status(201).json({
            message:"User Profile successfully!",
            userId:newUser._id,
            Data:ownProfile(newUser),
            ...(clerkId ? { token: signToken(newUser), user: sessionUser(newUser) } : {}),
        })

    } catch (error) {
        console.error(error)
        if (isClientError(error)) {
            return res.status(400).json({ error: error.message })
        }
        res.status(500).json({ error: "Server error. Please try again later." })
    }
    
})


userRouter.post("/login", loginLimiter, async(req,res)=>{
    try {
        const {email,password}=req.body
        if(!email||!password){
            return res.status(400).json({ error: "Email and password are required!" })
        }

        const user=await User.findOne({email}).select("+password")
        if(!user){
            return res.status(401).json({ error: "Invalid credentials!" });
        }

        const isMatch=user.password && await bcrypt.compare(password,user.password)
        if(!isMatch){
            return res.status(401).json({ error: "Invalid credentials!" });
        }

        const token=signToken(user)

        res.cookie("token",token,{
            httpOnly:true,
            secure:process.env.NODE_ENV==="production",
            sameSite:"lax"
        })

        return res.status(200).json({
            message:"Login Successful",
            token,
            user:sessionUser(user)
        })

    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Server error. Please try again later." });
    }
})


// Exchange a Clerk session (how the frontend signs users in) for this API's
// JWT, which carries the user's MongoDB id and role for authorizeRoles().
userRouter.post("/session", accountLimiter, async (req, res) => {
    const authHeader = req.headers.authorization || ""
    if (!authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Missing sign-in session" })
    }

    let claims
    try {
        claims = await verifyClerkToken(authHeader.slice(7))
    } catch (error) {
        console.warn("Clerk sign-in rejected:", error.message)
        return res.status(401).json({ error: "Invalid sign-in session. Please sign in again." })
    }

    try {
        let user = await User.findOne({ clerkId: claims.sub })

        // Profiles created before Clerk linking existed: link by the Clerk
        // account's verified email (only possible when CLERK_SECRET_KEY is set).
        if (!user) {
            const email = await getVerifiedClerkEmail(claims.sub)
            if (email) {
                user = await User.findOneAndUpdate(
                    { email, clerkId: { $exists: false } },
                    { clerkId: claims.sub },
                    { new: true }
                )
            }
        }

        if (!user) {
            return res.status(404).json({ error: "PROFILE_NOT_FOUND" })
        }

        return res.status(200).json({ token: signToken(user), user: sessionUser(user) })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: "Server error. Please try again later." })
    }
})


userRouter.post("/logout",(req,res)=>{
    res.clearCookie("token", { httpOnly: true, secure: process.env.NODE_ENV==="production", sameSite: "lax" })
        .status(200)
        .json({ message: "Logged out" })
})

userRouter.put("/:id", authenticate, async (req, res) => {
    const { id } = req.params;
    // email is the account's identity and cannot be changed here
    const { name, age, location, weight, bloodType,contactNumber,requested_type} = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: "Invalid ID format" });
    }

    if (id !== String(req.user.userId)) {
        return res.status(403).json({ message: "You can only update your own profile" });
    }

    try {
        const updatedUser = await User.findByIdAndUpdate(id,
        { name, age, location, weight, bloodType,contactNumber,requested_type},{ new: true, runValidators: true });
        if (!updatedUser) {
            return res.status(404).json({ message: "User not found" });
        }
        res.status(200).json({message: "User profile updated successfully!",updatedUser: ownProfile(updatedUser),});
        } catch (error) {
            console.error(error);
            if (isClientError(error)) {
                return res.status(400).json({ message: error.message });
            }
            res.status(500).json({ message: "Failed to update user. Please try again later." });
        }
    });

module.exports={userRouter}