const service = require("../services/voucherService");
exports.validate = async (req, res) => {
  const data = await service.validate(req.user.id, req.body);
  res.json({
    success: true,
    data
  });
};
