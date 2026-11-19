import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import 'core/services/auth_service.dart';
import 'core/services/deep_links.dart';
import 'core/services/institution_service.dart';
import 'core/services/push_service.dart';
import 'core/services/theme_provider.dart';

import 'features/auth/screens/forgot_password_screen.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/auth/screens/register_screen.dart';
import 'features/chat/screens/chat_screen.dart';
import 'features/dashboard/screens/dashboard_screen.dart';
import 'features/invitations/screens/invitations_screen.dart';
import 'features/invitations/services/invitation_service.dart';
import 'features/lineups/screens/lineups_screen.dart';
import 'features/onboarding/screens/onboarding_screen.dart';
import 'features/schedule/screens/schedule_screen.dart';
import 'features/sheet_music/services/sheet_music_repository.dart';
import 'features/splash/screens/splash_screen.dart';
import 'features/workforce/services/workforce_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  ErrorWidget.builder = (FlutterErrorDetails details) {
    return Material(
      color: const Color(0xFFF7F4EF),
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Text(
              'Ten fragment się nie załadował. Wróć do poprzedniego ekranu i spróbuj ponownie.',
              textAlign: TextAlign.center,
            ),
            if (kDebugMode) ...[
              const SizedBox(height: 12),
              Text(details.exceptionAsString(), textAlign: TextAlign.center, style: const TextStyle(fontSize: 12)),
            ],
          ],
        ),
      ),
    );
  };
  Intl.defaultLocale = 'pl';
  await initializeDateFormatting('pl');
  try {
    await Firebase.initializeApp();
  } catch (_) {
    // Aplikacja i centrum powiadomień działają także w środowisku lokalnym bez
    // skonfigurowanego projektu Firebase; jedynie systemowy push jest pomijany.
  }
  SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);
  // AppLinks tworzymy jak najwcześniej, żeby nie zgubić linku z zimnego startu.
  runApp(GroupAdminApp(links: AppLinks().uriLinkStream));
}

class GroupAdminApp extends StatefulWidget {
  /// Linki otwierające aplikację (np. `groupadmin://invite/{token}`,
  /// `groupadmin://schedule/{event_id}`).
  final Stream<Uri>? links;

  const GroupAdminApp({super.key, this.links});

  @override
  State<GroupAdminApp> createState() => _GroupAdminAppState();
}

class _GroupAdminAppState extends State<GroupAdminApp> {
  late final AuthService _authService;
  late final ThemeProvider _themeProvider;
  late final WorkforceService _workforceService;
  late final InvitationService _invitationService;
  late final InstitutionService _institutionService;
  late final SheetMusicRepository _sheetMusicRepository;
  final PushService _pushService = PushService();
  final GlobalKey<ScaffoldMessengerState> _messengerKey = GlobalKey<ScaffoldMessengerState>();
  StreamSubscription<Uri>? _linkSubscription;
  StreamSubscription<PushMessage>? _foregroundSubscription;
  GoRouter? _router;
  bool _pushRegistrationStarted = false;
  // Link (zaproszenie, grafik, czat) czeka na zalogowanie i ewentualny onboarding.
  String? _pendingLinkPath;

  @override
  void initState() {
    super.initState();
    _authService = AuthService();
    _themeProvider = ThemeProvider();
    _workforceService = WorkforceService();
    _invitationService = InvitationService();
    _institutionService = InstitutionService();
    _sheetMusicRepository = SheetMusicRepository();
    _authService.addListener(_handleAuthStateChanged);
    _linkSubscription = widget.links?.listen(_handleLink, onError: (_) {});
    _foregroundSubscription = _pushService.foreground.listen(_handleForegroundPush);
    unawaited(_pushService.start(onOpen: _openPush));
  }

  void _handleLink(Uri uri) {
    final path = routerPathFromUri(uri);
    if (path == null) return;
    final router = _router;
    if (router == null || !_authService.isAuthenticated) {
      _pendingLinkPath = path;
    } else {
      router.go(path);
    }
  }

  void _openPush(PushMessage message) {
    final uri = Uri.tryParse(message.link ?? '');
    if (uri != null) _handleLink(uri);
  }

  void _handleForegroundPush(PushMessage message) {
    if (!_authService.isAuthenticated) return;
    unawaited(_workforceService.refreshNotifications().catchError((_) {}));
    // iOS pokazuje baner systemowy także na pierwszym planie; Android nie.
    if (defaultTargetPlatform != TargetPlatform.android || message.title == null) return;
    final uri = Uri.tryParse(message.link ?? '');
    final path = uri == null ? null : routerPathFromUri(uri);
    _messengerKey.currentState?.showSnackBar(
      SnackBar(
        content: Text([message.title, message.body].whereType<String>().join('\n')),
        action: path == null ? null : SnackBarAction(label: 'Otwórz', onPressed: () => _router?.go(path)),
      ),
    );
  }

  void _handleAuthStateChanged() {
    if (_authService.isAuthenticated && !_pushRegistrationStarted) {
      _pushRegistrationStarted = true;
      unawaited(_workforceService.registerPushToken());
    } else if (!_authService.isAuthenticated && _pushRegistrationStarted) {
      _pushRegistrationStarted = false;
      unawaited(_workforceService.stopPushTokenRefresh());
      _invitationService.clear();
      unawaited(_institutionService.clear());
      // Nuty są licencjonowane per angaż — nie zostawiamy ich po wylogowaniu.
      unawaited(_sheetMusicRepository.clear().catchError((_) {}));
    }
  }

  @override
  void dispose() {
    _authService.removeListener(_handleAuthStateChanged);
    unawaited(_linkSubscription?.cancel());
    unawaited(_foregroundSubscription?.cancel());
    unawaited(_pushService.dispose());
    _workforceService.dispose();
    _invitationService.dispose();
    _institutionService.dispose();
    super.dispose();
  }

  void _initRouterOnce() {
    if (_router != null) return;

    _router = GoRouter(
      refreshListenable: _authService,
      initialLocation: _authService.isAuthenticated ? '/dashboard' : '/login',
      redirect: (context, state) {
        final isAuth = _authService.isAuthenticated;
        final loc = state.matchedLocation;
        final isAuthRoute =
            loc == '/login' || loc == '/register' || loc == '/forgot-password';
        final isInvite = loc.startsWith('/invite/');

        if (!isAuth) {
          if (isInvite) _pendingLinkPath = loc;
          return isAuthRoute ? null : '/login';
        }
        if (_authService.onboardingPending) {
          return loc == '/onboarding' ? null : '/onboarding';
        }
        final pendingLink = _pendingLinkPath;
        if (pendingLink != null) {
          _pendingLinkPath = null;
          if (state.uri.toString() != pendingLink) return pendingLink;
        }
        if (isAuthRoute || loc == '/onboarding') return '/dashboard';
        return null;
      },
      routes: [
        GoRoute(
          path: '/login',
          builder: (context, state) => const LoginScreen(),
        ),
        GoRoute(
          path: '/register',
          builder: (context, state) => const RegisterScreen(),
        ),
        GoRoute(
          path: '/forgot-password',
          builder: (context, state) => const ForgotPasswordScreen(),
        ),
        GoRoute(
          path: '/dashboard',
          builder: (context, state) => DashboardScreen(initialTab: state.uri.queryParameters['tab']),
          routes: [
            GoRoute(
              path: 'schedule/:eventId',
              builder: (context, state) => ScheduleEventScreen(eventId: int.parse(state.pathParameters['eventId']!)),
            ),
            GoRoute(
              path: 'lineups/:eventId',
              builder: (context, state) => LineupEventScreen(eventId: int.parse(state.pathParameters['eventId']!)),
            ),
            GoRoute(
              path: 'chat/:channelId',
              builder: (context, state) => ChatChannelScreen(channelId: int.parse(state.pathParameters['channelId']!)),
            ),
          ],
        ),
        GoRoute(
          path: '/onboarding',
          builder: (context, state) => const OnboardingScreen(),
        ),
        GoRoute(
          path: '/invite/:token',
          builder: (context, state) =>
              InvitationLinkScreen(token: state.pathParameters['token']!),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: _authService),
        ChangeNotifierProvider.value(value: _themeProvider),
        ChangeNotifierProvider.value(value: _workforceService),
        ChangeNotifierProvider.value(value: _invitationService),
        ChangeNotifierProvider.value(value: _institutionService),
        Provider.value(value: _sheetMusicRepository),
        Provider.value(value: _pushService),
      ],
      child: Consumer<AuthService>(
        builder: (context, auth, _) {
          if (!auth.isInitialized) {
            return const MaterialApp(
              debugShowCheckedModeBanner: false,
              home: SplashScreen(),
            );
          }

          _initRouterOnce();

          return Consumer<ThemeProvider>(
            builder: (context, themeProvider, _) {
              return MaterialApp.router(
                title: 'Group Admin',
                debugShowCheckedModeBanner: false,
                scaffoldMessengerKey: _messengerKey,
                theme: themeProvider.currentTheme.toThemeData(),
                locale: const Locale('pl'),
                supportedLocales: const [Locale('pl')],
                localizationsDelegates: const [
                  GlobalMaterialLocalizations.delegate,
                  GlobalWidgetsLocalizations.delegate,
                  GlobalCupertinoLocalizations.delegate,
                ],
                routerConfig: _router,
              );
            },
          );
        },
      ),
    );
  }
}
