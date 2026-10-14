// tests/zap/scripts/jwt-auth.js
// Graal.js – Script-based Authentication: ZWRACA HttpMessage
var ScriptVars = Java.type("org.zaproxy.zap.extension.script.ScriptVars");

function getRequiredParamsNames() {
  // hardcode'ujemy loginUrl, bo na razie skanujemy tylko admina
  return ["loginUrl", "tokenJsonKey"];
}
function getOptionalParamsNames() { return []; }
function getCredentialsParamsNames() { return ["username", "password"]; }

function authenticate(helper, paramsValues, credentials) {
  var loginUrl = paramsValues.get("loginUrl"); // np. https://.../admin/login
  var tokenKey = paramsValues.get("tokenJsonKey"); // "access_token"

  var email = credentials.getParam("username");
  var pass  = credentials.getParam("password");

  var body = JSON.stringify({ email: email, password: pass });

  var msg = helper.prepareMessage();
  msg.setRequestHeader("POST " + loginUrl + " HTTP/1.1");
  msg.getRequestHeader().setHeader("Content-Type", "application/json");
  msg.setRequestBody(body);
  msg.getRequestHeader().setContentLength(msg.getRequestBody().length());
  helper.sendAndReceive(msg);

  try {
    var resp = msg.getResponseBody().toString();
    var token = JSON.parse(resp)[tokenKey];
    if (token && String(token).length > 0) {
      ScriptVars.setGlobalVar("token_" + email, token);
    }
  } catch (e) { /* zostawiamy msg do diagnostyki */ }

  return msg;
}
