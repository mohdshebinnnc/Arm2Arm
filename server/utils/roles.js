// Anyone may sign up as a Donor or Recipient. Hospital / Blood-Banks accounts can
// create camps and requests, so they only get those permissions after an admin
// approves them (orgApproved, set with `npm run approve-org`).
const ORG_ROLES = ["Hospital", "Blood-Banks"];

const isPendingOrg = (user) => ORG_ROLES.includes(user.requested_type) && !user.orgApproved;

// The role a user may act as right now (null while an org account awaits approval)
const effectiveRole = (user) => (isPendingOrg(user) ? null : user.requested_type);

module.exports = { ORG_ROLES, isPendingOrg, effectiveRole };
