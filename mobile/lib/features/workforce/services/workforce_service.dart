import 'dart:async';
import 'dart:convert';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import '../../../core/network/api_client.dart';
import '../models/workforce_models.dart';

class WorkforceService extends ChangeNotifier {
  PerformerProfileModel? profile;
  List<AvailabilityModel> availability = [];
  List<EngagementModel> engagements = [];
  List<WorkforceNotificationModel> notifications = [];
  Map<String, dynamic>? billingProfile;
  Map<String, dynamic>? consents;
  bool loading = false;
  String? error;
  StreamSubscription<String>? _tokenSubscription;

  int get unreadCount =>
      notifications.where((item) => item.readAt == null).length;

  Future<void> loadAll() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      await Future.wait([
        loadProfile(),
        loadAvailability(),
        loadEngagements(),
        loadNotifications(),
        loadBillingProfile(),
        loadConsents(),
      ]);
    } catch (exception) {
      error = exception.toString();
    } finally {
      loading = false;
      notifyListeners();
    }
  }

  Future<void> loadProfile() async {
    try {
      final data = await ApiClient.get('/users/workforce/profile');
      profile = PerformerProfileModel.fromJson(
        Map<String, dynamic>.from(data as Map),
      );
    } on ApiException catch (exception) {
      if (exception.statusCode == 404) {
        profile = null;
        return;
      }
      rethrow;
    }
  }

  Future<void> saveProfile(PerformerProfileModel value) async {
    final data = await ApiClient.put(
      '/users/workforce/profile',
      body: value.toJson(),
    );
    profile = PerformerProfileModel.fromJson(
      Map<String, dynamic>.from(data as Map),
    );
    notifyListeners();
  }

  Future<void> loadAvailability() async {
    try {
      final data = await ApiClient.get('/users/workforce/availability') as List;
      availability = data
          .map(
            (item) => AvailabilityModel.fromJson(
              Map<String, dynamic>.from(item as Map),
            ),
          )
          .toList();
    } on ApiException catch (exception) {
      if (exception.statusCode == 404) {
        availability = [];
        return;
      }
      rethrow;
    }
  }

  Future<void> addAvailability(
    DateTime start,
    DateTime end, {
    String? note,
  }) async {
    await ApiClient.post(
      '/users/workforce/availability',
      body: {
        'starts_at': start.toUtc().toIso8601String(),
        'ends_at': end.toUtc().toIso8601String(),
        'status': 'available',
        'note': note,
      },
    );
    await loadAvailability();
    notifyListeners();
  }

  Future<void> deleteAvailability(int id) async {
    await ApiClient.delete('/users/workforce/availability/$id');
    availability.removeWhere((item) => item.id == id);
    notifyListeners();
  }

  Future<void> loadEngagements() async {
    try {
      final data = await ApiClient.get('/users/workforce/engagements') as List;
      engagements = data
          .map(
            (item) => EngagementModel.fromJson(
              Map<String, dynamic>.from(item as Map),
            ),
          )
          .toList();
    } on ApiException catch (exception) {
      if (exception.statusCode == 404) {
        engagements = [];
        return;
      }
      rethrow;
    }
  }

  Future<void> respondToEngagement(int id, String status) async {
    await ApiClient.patch(
      '/users/workforce/engagements/$id',
      body: {'status': status},
    );
    await Future.wait([loadEngagements(), loadNotifications()]);
    notifyListeners();
  }

  Future<List<DayPlanItemModel>> loadDayPlan(int eventId) async {
    final data =
        await ApiClient.get('/users/workforce/events/$eventId/day-plan')
            as List;
    return data
        .map(
          (item) =>
              DayPlanItemModel.fromJson(Map<String, dynamic>.from(item as Map)),
        )
        .toList();
  }

  Future<void> loadNotifications() async {
    final data = await ApiClient.get('/users/workforce/notifications') as List;
    notifications = data
        .map(
          (item) => WorkforceNotificationModel.fromJson(
            Map<String, dynamic>.from(item as Map),
          ),
        )
        .toList();
  }

  Future<void> refreshNotifications() async {
    await loadNotifications();
    notifyListeners();
  }

  Future<void> markNotificationRead(int id) async {
    await ApiClient.patch('/users/workforce/notifications/$id/read');
    await loadNotifications();
    notifyListeners();
  }

  Future<ContractModel> loadContract(int id) async {
    final data = await ApiClient.get('/users/workforce/contracts/$id');
    return ContractModel.fromJson(Map<String, dynamic>.from(data as Map));
  }

  Future<ContractModel> acceptContract(int id, String fullName) async {
    final data = await ApiClient.post(
      '/users/workforce/contracts/$id/accept',
      body: {'accepted_by_name': fullName, 'confirmed': true},
    );
    await Future.wait([loadNotifications(), loadEngagements()]);
    notifyListeners();
    return ContractModel.fromJson(Map<String, dynamic>.from(data as Map));
  }

  Future<String> exportPersonalData() async {
    final data = await ApiClient.get('/users/workforce/data-export');
    return const JsonEncoder.withIndent('  ').convert(data);
  }

  Future<void> loadBillingProfile() async {
    try {
      final data = await ApiClient.get('/users/workforce/billing-profile');
      billingProfile = Map<String, dynamic>.from(data as Map);
    } on ApiException catch (exception) {
      if (exception.statusCode == 404) {
        billingProfile = null;
        return;
      }
      rethrow;
    }
  }

  Future<void> saveBillingProfile(Map<String, dynamic> value) async {
    final data = await ApiClient.put(
      '/users/workforce/billing-profile',
      body: value,
    );
    billingProfile = Map<String, dynamic>.from(data as Map);
    notifyListeners();
  }

  Future<void> loadConsents() async {
    try {
      final data = await ApiClient.get('/users/workforce/consents');
      consents = Map<String, dynamic>.from(data as Map);
    } on ApiException catch (exception) {
      if (exception.statusCode == 404) {
        consents = null;
        return;
      }
      rethrow;
    }
  }

  Future<void> saveConsents(Map<String, dynamic> value) async {
    final data = await ApiClient.put('/users/workforce/consents', body: value);
    consents = Map<String, dynamic>.from(data as Map);
    notifyListeners();
  }

  Future<void> registerPushToken() async {
    if (kIsWeb) return;
    try {
      final messaging = FirebaseMessaging.instance;
      await messaging.requestPermission(alert: true, badge: true, sound: true);
      await messaging.setForegroundNotificationPresentationOptions(
        alert: true,
        badge: true,
        sound: true,
      );
      final token = await messaging.getToken();
      if (token != null && token.isNotEmpty) {
        await _sendToken(token);
      }
      await _tokenSubscription?.cancel();
      _tokenSubscription = messaging.onTokenRefresh.listen(_sendToken);
    } catch (_) {
      // Centrum powiadomień w API nadal działa, nawet gdy systemowy push nie
      // jest dostępny na danym urządzeniu lub w środowisku deweloperskim.
    }
  }

  Future<void> _sendToken(String token) async {
    final platform = defaultTargetPlatform == TargetPlatform.iOS
        ? 'ios'
        : 'android';
    await ApiClient.put(
      '/users/workforce/device-token',
      body: {'token': token, 'platform': platform},
    );
  }

  Future<void> stopPushTokenRefresh() async {
    await _tokenSubscription?.cancel();
    _tokenSubscription = null;
  }

  Future<void> unregisterPushToken() async {
    if (kIsWeb) return;
    try {
      final messaging = FirebaseMessaging.instance;
      final token = await messaging.getToken();
      if (token != null && token.isNotEmpty) {
        await ApiClient.delete(
          '/users/workforce/device-token?token=${Uri.encodeQueryComponent(token)}',
        );
      }
      await messaging.deleteToken();
    } catch (_) {
      // Wylogowanie nie może zostać zablokowane przez niedostępne FCM/API.
    } finally {
      await stopPushTokenRefresh();
    }
  }

  @override
  void dispose() {
    unawaited(stopPushTokenRefresh());
    super.dispose();
  }
}
