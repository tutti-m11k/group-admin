/// Wyciąga token zaproszenia z linku `groupadmin://invite/{token}` albo z
/// fallbacku https `https://<domena>/invite/{token}` (lub `/zaproszenie/{token}`,
/// strona landingu). Zwraca null dla innych linków.
String? inviteTokenFromUri(Uri uri) {
  final List<String> segments;
  if (uri.scheme == 'groupadmin') {
    // Host to pierwszy człon: groupadmin://invite/TOKEN -> host "invite".
    segments = [uri.host, ...uri.pathSegments].where((part) => part.isNotEmpty).toList();
  } else if (uri.scheme == 'https' || uri.scheme == 'http') {
    segments = uri.pathSegments.where((part) => part.isNotEmpty).toList();
  } else {
    return null;
  }
  if (segments.length != 2 || !const {'invite', 'zaproszenie'}.contains(segments.first)) return null;
  final token = segments[1].trim();
  return token.isEmpty ? null : token;
}
