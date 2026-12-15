const jwt = require("jsonwebtoken");
const { User } = require("../models/user");
const { isPendingOrg, effectiveRole } = require("../utils/roles");

const readToken = (req) => {
    const authHeader = req.headers?.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
    const decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET, { algorithms: ["HS256"] });
    return {
        userId: decoded.userId,
        email: decoded.email,
        role: decoded.role,
        pendingRole: decoded.pendingRole,
        clerkId: decoded.clerkId,
    };
};

const authenticate = async (req, res, next) => {
    try {
        const user = readToken(req);
        if (!user) return res.status(401).json({ msg: "Login Please" });
        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({ msg: "Invalid or Expired Token" });
    }
};

// For public routes that show extra detail to signed-in users.
const optionalAuth = (req, res, next) => {
    try {
        req.user = readToken(req) || undefined;
    } catch (error) {
        req.user = undefined;
    }
    next();
};

// The role is read from the database on every protected request (not trusted
// from the token), so role changes and approval revocations apply immediately.
const authorizeRoles = (...allowedRoles) => async (req, res, next) => {
    let account;
    try {
        account = await User.findById(req.user?.userId).select("requested_type orgApproved").lean();
    } catch (error) {
        account = null;
    }
    if (!account) return res.status(401).json({ msg: "Account not found. Please sign in again." });

    req.user.role = effectiveRole(account);
    if (!allowedRoles.includes(req.user.role)) {
        if (isPendingOrg(account) && allowedRoles.includes(account.requested_type)) {
            return res.status(403).json({ msg: `Your ${account.requested_type} account is awaiting admin approval` });
        }
        return res.status(403).json({ msg: "You are not authorized to perform this action" });
    }

    next();
};

// Records may have been created with either the MongoDB user id (current API)
// or the Clerk user id (older frontend builds). Both identify the same owner.
const ownerIds = (user) => [user?.userId, user?.clerkId].filter(Boolean).map(String);

module.exports = { authenticate, optionalAuth, authorizeRoles, ownerIds };
