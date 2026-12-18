// @plutojl/cli 0.13.1 listens on every interface and takes any Host header,
// and its tools run code: keep it on loopback and refuse other hosts (DNS rebinding)
const http = require("http");

const listen = http.Server.prototype.listen;
http.Server.prototype.listen = function (port, ...rest) {
  if (
    typeof port === "number" &&
    (rest.length === 0 || typeof rest[0] === "function")
  ) {
    return listen.call(this, port, "127.0.0.1", ...rest);
  }
  return listen.call(this, port, ...rest);
};

const emit = http.Server.prototype.emit;
http.Server.prototype.emit = function (event, req, res) {
  if (
    event === "request" &&
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || "")
  ) {
    res.writeHead(403).end();
    return true;
  }
  return emit.apply(this, arguments);
};
