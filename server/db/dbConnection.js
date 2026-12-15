const mongoose=require("mongoose")

// Name of the live production database. Local runs that connect to it get a loud
// warning, because anything created or deleted locally changes real data.
const PRODUCTION_DB_NAME = process.env.PRODUCTION_DB_NAME || "ARM2ARM"

const DbConnection=async()=>{
    await mongoose.connect(process.env.mongoURL)
        .then(() => {
            const { host, name } = mongoose.connection
            console.log(`MongoDB connected successfully (host: ${host}, database: ${name})`)
            if (name === PRODUCTION_DB_NAME && process.env.NODE_ENV !== "production") {
                console.warn("\n⚠️  WARNING: this local server is using the PRODUCTION database. Creating, editing or deleting data here changes live data.\n   For local development set mongoURL to a separate database (see server/.env.example).\n")
            }
        })
        .catch((error)=> console.log("Failed to connect to MongoDB:", error.message))
}

module.exports=DbConnection