module.exports = async function (context, req, docs) {
  context.res = { headers: { "Content-Type": "application/json" }, body: docs };
};
