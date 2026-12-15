const express=require("express")
const path=require("path")
require("dotenv").config({ path: path.join(__dirname, ".env") })
const DbConnection =require("./db/dbConnection")
const cors=require("cors")
const {userRouter}=require("./routes/user.route")
const {requestRouter}=require("./routes/bloodRequest.route")
const {findBloodRouter}=require("./routes/FindBlood.route")
const {donationCampRouter}=require("./routes/donationCamp.route")
const {smsRouter}=require("./routes/sendSmsRoute")
const { apiLimiter } = require("./middleware/rateLimit")

// Browsers may only call the API from these frontends (comma-separated CORS_ORIGINS)
const DEFAULT_CORS_ORIGINS = "http://localhost:5173,http://localhost:4173,https://arm-2-arm-blood-donation.vercel.app"
const allowedOrigins = (process.env.CORS_ORIGINS || DEFAULT_CORS_ORIGINS).split(",").map((o) => o.trim()).filter(Boolean)


const app=express()
app.disable("x-powered-by")
// Behind a hosting proxy (Render) the client IP comes from X-Forwarded-For; needed for rate limiting
app.set("trust proxy", Number(process.env.TRUST_PROXY ?? (process.env.NODE_ENV === "production" ? 1 : 0)))
app.use(cors({ origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)) }))
app.use(apiLimiter)
app.use(express.json({ limit: "100kb" }))

DbConnection()


app.use("/user",userRouter)
app.use("/BloodRequest",requestRouter)
app.use("/findBlood",findBloodRouter)
app.use("/donationCamps",donationCampRouter)
app.use("/api",smsRouter)

// Malformed JSON bodies and other unhandled errors: reply with JSON, never a stack trace
app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ error: "Malformed JSON in request body" })
    }
    if (err.status && err.status < 500) {
        return res.status(err.status).json({ error: err.expose ? err.message : "Bad request" })
    }
    console.error(err)
    res.status(500).json({ error: "Server error. Please try again later." })
})



const PORT = process.env.PORT || 9000

app.listen(PORT,()=>{
    console.log(`Server is running on  http://localhost:${PORT}`)
})
