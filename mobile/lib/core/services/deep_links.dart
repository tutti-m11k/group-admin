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

/// Ekrany pracownika instytucji, które otwierają linki z powiadomień.
const appLinkTabs = {'schedule', 'lineups', 'chat'};

/// Ścieżka w routerze dla `groupadmin://schedule|lineups|chat[/{id}]`:
/// bez identyfikatora otwiera zakładkę, z identyfikatorem jej szczegóły.
/// Zwraca null dla innych linków (zaproszenia obsługuje [inviteTokenFromUri]).
String? appPathFromUri(Uri uri) {
  if (uri.scheme != 'groupadmin') return null;
  final segments = [uri.host, ...uri.pathSegments].where((part) => part.isNotEmpty).toList();
  if (segments.isEmpty || !appLinkTabs.contains(segments.first)) return null;
  if (segments.length == 1) return '/dashboard?tab=${segments.first}';
  final id = int.tryParse(segments[1]);
  if (segments.length != 2 || id == null || id <= 0) return null;
  return '/dashboard/${segments.first}/$id';
}

/// Ścieżka dla dowolnego obsługiwanego linku, także zaproszenia.
String? routerPathFromUri(Uri uri) {
  final token = inviteTokenFromUri(uri);
  if (token != null) return '/invite/${Uri.encodeComponent(token)}';
  return appPathFromUri(uri);
}
