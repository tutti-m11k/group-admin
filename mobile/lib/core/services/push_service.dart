import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

/// Push z backendu: worker wysyła `data: {link, kind}` obok tytułu i treści.
class PushMessage {
  final String? kind;
  final String? link;
  final String? title;
  final String? body;

  const PushMessage({this.kind, this.link, this.title, this.body});

  factory PushMessage.fromRemote(RemoteMessage message) {
    String? value(String key) {
      final raw = message.data[key]?.toString().trim();
      return raw == null || raw.isEmpty ? null : raw;
    }

    return PushMessage(
      kind: value('kind'),
      link: value('link'),
      title: message.notification?.title,
      body: message.notification?.body,
    );
  }

  /// Zmiany grafiku odświeżają go bez otwierania ekranu.
  bool get refreshesSchedule =>
      const {'event_changed', 'event_cancelled'}.contains(kind) || (link?.startsWith('groupadmin://schedule') ?? false);

  bool get refreshesChat => kind == 'chat_message' || (link?.startsWith('groupadmin://chat') ?? false);
}

/// Pushe na pierwszym planie trafiają do [foreground]; dotknięcie powiadomienia
/// (także przy zimnym starcie) wywołuje `onOpen` z linkiem.
class PushService {
  final _foreground = StreamController<PushMessage>.broadcast();
  final List<StreamSubscription<RemoteMessage>> _subscriptions = [];

  Stream<PushMessage> get foreground => _foreground.stream;

  Future<void> start({required void Function(PushMessage message) onOpen}) async {
    if (kIsWeb || Firebase.apps.isEmpty || _subscriptions.isNotEmpty) return;
    try {
      _subscriptions
        ..add(FirebaseMessaging.onMessage.listen((message) => _foreground.add(PushMessage.fromRemote(message))))
        ..add(FirebaseMessaging.onMessageOpenedApp.listen((message) => onOpen(PushMessage.fromRemote(message))));
      final initial = await FirebaseMessaging.instance.getInitialMessage();
      if (initial != null) onOpen(PushMessage.fromRemote(initial));
    } catch (_) {
      // Bez FCM (symulator, środowisko lokalne) zostaje centrum powiadomień w API.
    }
  }

  Future<void> dispose() async {
    for (final subscription in _subscriptions) {
      await subscription.cancel();
    }
    _subscriptions.clear();
    await _foreground.close();
  }
}
