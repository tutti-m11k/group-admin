// tests/zap/scripts/bearer-header.js
var ScriptVars = Java.type('org.zaproxy.zap.extension.script.ScriptVars');

function sendingRequest(msg, initiator, helper) {
  var user = msg.getUser ? msg.getUser() : null;
  if (!user) return;

  var creds = user.getAuthenticationCredentials ? user.getAuthenticationCredentials() : null;
  var email = creds ? creds.getParam("username") : null;
  if (!email) return;

  var token = ScriptVars.getGlobalVar("token_" + email);
  if (token && String(token).length > 0) {
    msg.getRequestHeader().setHeader("Authorization", "Bearer " + token);
  }
}
function responseReceived(msg, initiator, helper) {}
