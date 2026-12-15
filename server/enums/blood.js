const BloodTypeEnums = [
    "A+",
    "A-",
    "B+",
    "B-",
    "AB+",
    "AB-",
    "O+",
    "O-"
  ];

// CommonJS export (the server is a CommonJS project). `.default` keeps the
// existing `const { default: BloodTypeEnums } = require(...)` imports working.
module.exports = BloodTypeEnums;
module.exports.default = BloodTypeEnums;
